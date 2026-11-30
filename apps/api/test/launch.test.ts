import { after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  handleCallback,
  handleStart,
  handleStop,
  runLeadNudges,
  type BotReply,
} from '../src/bot/funnel.js';
import { DAY_MS } from '../src/lib/dates.js';
import { LAUNCH_BATCH, launchPlan, runDelayNotice, runLaunch } from '../src/launch.js';
import { as, makeApp, prisma, psychologistAndClient, resetDb } from './helpers.js';

const app = makeApp();
const deps = { prisma, botUsername: 'pushok_care_bot', webAppUrl: 'https://app.example' };

let sent: { tgId: bigint; replies: BotReply[] }[] = [];
let sleeps = 0;
const launchDeps = {
  ...deps,
  reply: async (tgId: bigint, replies: BotReply[]) => (sent.push({ tgId, replies }), true),
  sleep: async () => {
    sleeps += 1;
  },
};
const textFor = (tg: number) =>
  sent
    .filter((s) => s.tgId === BigInt(tg))
    .flatMap((s) => s.replies.map((r) => r.text))
    .join('\n');
const buttonFor = (tg: number) =>
  sent
    .filter((s) => s.tgId === BigInt(tg))
    .flatMap((s) => s.replies.flatMap((r) => r.buttons?.flat() ?? []))[0];

beforeEach(async () => {
  sent = [];
  sleeps = 0;
  await resetDb();
});
after(async () => {
  await app.close();
  await prisma.$disconnect();
});

async function pick(tg: number, branch: string) {
  await handleStart(deps, BigInt(tg), '');
  await handleCallback(deps, BigInt(tg), `br:${branch}`);
}

test('день запуска: каждому своя дорожка, один раз', async () => {
  await pick(1, 'HAS_PSY'); // психолог не подключился
  await pick(2, 'HAS_PSY'); // психолог подключился
  await pick(3, 'NO_PSY');
  await pick(4, 'PSYCHOLOGIST'); // принят в пилот
  await pick(5, 'PSYCHOLOGIST'); // заполнил анкету, без решения → очередь
  await pick(6, 'PSYCHOLOGIST'); // анкету не заполнил → не пишем
  await handleStart(deps, 7n, ''); // не ответил на вопрос → не пишем
  await pick(8, 'NO_PSY');
  await handleStop(deps, 8n); // отписался → не пишем

  // Психолог подключился к клиенту 2 по ссылке cl_
  const lead2 = await prisma.lead.findUniqueOrThrow({ where: { tgId: 2n } });
  await handleStart(deps, 500n, `cl_${lead2.refCode}`);
  await app.inject({
    method: 'POST',
    url: '/api/psychologist/register',
    headers: as(500),
    payload: { displayName: 'Мария' },
  });
  await app.inject({
    method: 'POST',
    url: `/api/p/referrals/${lead2.refCode}/invite`,
    headers: as(500),
  });

  await prisma.lead.update({ where: { tgId: 4n }, data: { pilotStatus: 'ACCEPTED' } });
  for (const v of ['pf:0:schema', 'pf:1:lt5', 'pf:2:oral']) await handleCallback(deps, 5n, v);

  assert.deepEqual(await launchPlan(prisma), {
    NOT_SENT_TO_PSY: 1,
    PSY_CONNECTED: 1,
    NO_PSY: 1,
    PILOT_ACCEPTED: 1,
    PILOT_QUEUED: 1,
  });

  const r = await runLaunch(launchDeps);
  assert.deepEqual(r, { sent: 5, failed: 0 });
  assert.match(textFor(1), /Пушок родился! Перешли это своему психологу/);
  assert.match(textFor(1), new RegExp(`start=cl_[a-f0-9]{8}`));
  assert.match(textFor(2), /твой психолог уже здесь/);
  const inv = buttonFor(2);
  assert.ok(inv && 'webApp' in inv && /startapp=inv_/.test(inv.webApp));
  assert.match(textFor(3), /Пока он живёт только с психологами/);
  assert.match(textFor(4), /Добро пожаловать в пилот/);
  assert.match(textFor(5), /вы в очереди/);
  for (const tg of [6, 7, 8, 500]) assert.equal(textFor(tg), '');

  // Повторный запуск никому не пишет второй раз
  sent = [];
  assert.deepEqual(await runLaunch(launchDeps), { sent: 0, failed: 0 });
  assert.equal(await prisma.event.count({ where: { name: 'launch_sent' } }), 5);
});

test('порции: пауза между пачками под лимиты Телеграма', async () => {
  const n = LAUNCH_BATCH * 2 + 1;
  for (let i = 1; i <= n; i++) await pick(1000 + i, 'NO_PSY');
  const r = await runLaunch(launchDeps);
  assert.equal(r.sent, n);
  assert.equal(sleeps, 2);
});

test('клиентам, уже пришедшим в приложение, рассылку не шлём', async () => {
  await psychologistAndClient(app, 100, 200);
  await pick(200, 'HAS_PSY');
  assert.deepEqual(await runLaunch(launchDeps), { sent: 0, failed: 0 });
});

test('перенос: одно честное сообщение с датой тем, кто ждёт, и только один раз', async () => {
  await pick(1, 'NO_PSY');
  await pick(2, 'HAS_PSY');
  await handleStart(deps, 3n, ''); // не ответил — не ждёт запуска
  assert.deepEqual(await runDelayNotice(launchDeps, '25 ноября'), { sent: 2 });
  assert.match(textFor(1), /переносится на 25 ноября/);
  sent = [];
  assert.deepEqual(await runDelayNotice(launchDeps, '2 декабря'), { sent: 0 });
});

test('/stop: никаких напоминаний; /start возвращает', async () => {
  await handleStart(deps, 9n, '');
  const r = await handleStop(deps, 9n);
  assert.match(r[0]!.text, /\/start/);
  const nudged: bigint[] = [];
  const send = async (tgId: bigint) => (nudged.push(tgId), true);
  await runLeadNudges({ prisma, send }, new Date(Date.now() + 2 * DAY_MS));
  assert.deepEqual(nudged, []);
  await handleStart(deps, 9n, '');
  const lead = await prisma.lead.findUniqueOrThrow({ where: { tgId: 9n } });
  assert.equal(lead.unsubscribedAt, null);
});
