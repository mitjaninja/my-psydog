import { after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import type { PsyReferral, ShowPsyResponse } from '@psydog/shared';
import {
  handleCallback,
  handleStart,
  PSY_MESSAGE,
  PSY_REMINDER_MESSAGE,
  runRefNudges,
  type BotReply,
} from '../src/bot/funnel.js';
import { DAY_MS } from '../src/lib/dates.js';
import { PSY_CONNECTED_TEXT } from '../src/routes/referrals.js';
import { as, fakeNotifier, makeApp, prisma, resetDb } from './helpers.js';

const notifier = fakeNotifier();
const app = makeApp(notifier);
const deps = { prisma, botUsername: 'pushok_care_bot', webAppUrl: 'https://app.example' };
const CLIENT = 400;
const PSY = 500;
const PSY2 = 501;

beforeEach(async () => {
  notifier.sent.length = 0;
  notifier.replies.length = 0;
  await resetDb();
});
after(async () => {
  await app.close();
  await prisma.$disconnect();
});

const texts = (r: BotReply[]) => r.map((x) => x.text).join('\n');

async function showPsy() {
  const res = await app.inject({ method: 'GET', url: '/api/guest/show-psy', headers: as(CLIENT) });
  return res.json<ShowPsyResponse>();
}

async function register(tgId: number) {
  await app.inject({
    method: 'POST',
    url: '/api/psychologist/register',
    headers: as(tgId),
    payload: { displayName: `Психолог ${tgId}` },
  });
}

const referrals = async (tgId: number) =>
  (await app.inject({ method: 'GET', url: '/api/p/referrals', headers: as(tgId) })).json<
    PsyReferral[]
  >();

test('клиент: ссылка без имени, текст по умолчанию, «отправлено» = ветка «Есть»', async () => {
  const s = await showPsy();
  assert.match(s.link, /^https:\/\/t\.me\/psydog_test_bot\?start=cl_[a-f0-9]{8}$/);
  assert.equal(s.message, PSY_MESSAGE);
  const sent = await app.inject({
    method: 'POST',
    url: '/api/guest/show-psy/sent',
    headers: as(CLIENT),
  });
  assert.equal(sent.statusCode, 200);
  const lead = await prisma.lead.findUniqueOrThrow({ where: { tgId: BigInt(CLIENT) } });
  assert.equal(lead.branch, 'HAS_PSY');
  assert.ok(lead.refSentAt);
  // Пока ничего не отправлено в чат: клиент сам в Mini App
  assert.equal(notifier.replies.length, 0);
});

test('весь путь: психолог открыл ссылку → кабинет → карточка → приглашение в бот → клиент принял', async () => {
  const { link } = await showPsy();
  const code = link.split('cl_')[1]!;

  // Психолог открывает ссылку в боте — лендинг для психолога, а не вопрос «есть ли психолог»
  const landing = await handleStart(deps, BigInt(PSY), `cl_${code}`);
  assert.match(texts(landing), /Ваш клиент хочет делать практики с Пушком/);
  assert.doesNotMatch(texts(landing), /есть психолог\?/);
  const open = landing.flatMap((r) => r.buttons?.flat() ?? [])[0]!;
  assert.ok('webApp' in open && open.webApp === `https://app.example?startapp=cl_${code}`);
  const lead = await prisma.lead.findUniqueOrThrow({ where: { tgId: BigInt(CLIENT) } });
  assert.ok(lead.refOpenedAt);

  await register(PSY);
  assert.equal(await prisma.event.count({ where: { name: 'psy_registered_from_client' } }), 1);
  assert.deepEqual(await referrals(PSY), [{ code }]);

  // До приглашения психолог не видит клиента
  const before = await app.inject({ method: 'GET', url: '/api/p/clients', headers: as(PSY) });
  assert.deepEqual(before.json(), []);

  const inv = await app.inject({
    method: 'POST',
    url: `/api/p/referrals/${code}/invite`,
    headers: as(PSY),
  });
  assert.equal(inv.statusCode, 200);
  assert.equal(notifier.replies.length, 1);
  assert.equal(notifier.replies[0]!.tgId, BigInt(CLIENT));
  const msg = notifier.replies[0]!.replies[0]!;
  assert.equal(msg.text, PSY_CONNECTED_TEXT);
  const btn = msg.buttons![0]![0]!;
  assert.ok('webApp' in btn);
  const inviteCode = btn.webApp.split('inv_')[1]!;
  // Карточка исчезает после приглашения
  assert.deepEqual(await referrals(PSY), []);

  const accept = await app.inject({
    method: 'POST',
    url: `/api/invites/${inviteCode}/accept`,
    headers: as(CLIENT),
  });
  assert.equal(accept.statusCode, 200);
  assert.equal(await prisma.event.count({ where: { name: 'client_ref_invite_accepted' } }), 1);
  const after = await app.inject({ method: 'GET', url: '/api/p/clients', headers: as(PSY) });
  assert.equal(after.json<unknown[]>().length, 1);
});

test('ссылку открыли два психолога: клиент связан только с тем, чьё приглашение принял', async () => {
  const code = (await showPsy()).link.split('cl_')[1]!;
  for (const psy of [PSY, PSY2]) {
    await handleStart(deps, BigInt(psy), `cl_${code}`);
    await register(psy);
  }
  for (const psy of [PSY, PSY2]) {
    await app.inject({ method: 'POST', url: `/api/p/referrals/${code}/invite`, headers: as(psy) });
  }
  const [first, second] = notifier.replies.map((r) => {
    const b = r.replies[0]!.buttons![0]![0]!;
    return 'webApp' in b ? b.webApp.split('inv_')[1]! : '';
  });
  const ok = await app.inject({
    method: 'POST',
    url: `/api/invites/${second}/accept`,
    headers: as(CLIENT),
  });
  assert.equal(ok.statusCode, 200);
  const again = await app.inject({
    method: 'POST',
    url: `/api/invites/${first}/accept`,
    headers: as(CLIENT),
  });
  assert.equal(again.statusCode, 409);
  const client = await prisma.client.findFirstOrThrow({ include: { psychologist: true } });
  assert.equal(client.psychologist?.displayName, `Психолог ${PSY2}`);
});

test('чужой психолог не может пригласить по коду, который сам не открывал', async () => {
  const code = (await showPsy()).link.split('cl_')[1]!;
  await register(PSY);
  assert.deepEqual(await referrals(PSY), []);
  const res = await app.inject({
    method: 'POST',
    url: `/api/p/referrals/${code}/invite`,
    headers: as(PSY),
  });
  assert.equal(res.statusCode, 404);
  assert.equal(notifier.replies.length, 0);
  // Клиент сам открыл свою ссылку — это не «психолог открыл»
  await handleStart(deps, BigInt(CLIENT), `cl_${code}`);
  const lead = await prisma.lead.findUniqueOrThrow({ where: { tgId: BigInt(CLIENT) } });
  assert.equal(lead.refOpenedAt, null);
});

test('психолог не открыл ссылку за 7 дней — одно «Напомнить?», потом тишина', async () => {
  await handleCallback(deps, BigInt(CLIENT), 'br:HAS_PSY');
  const sent: { tgId: bigint; replies: BotReply[] }[] = [];
  const rdeps = {
    prisma,
    botUsername: 'pushok_care_bot',
    reply: async (tgId: bigint, replies: BotReply[]) => (sent.push({ tgId, replies }), true),
  };
  const now = Date.now();
  assert.deepEqual(await runRefNudges(rdeps, new Date(now + 6 * DAY_MS)), []);
  assert.deepEqual(await runRefNudges(rdeps, new Date(now + 7 * DAY_MS + 60_000)), [
    BigInt(CLIENT),
  ]);
  assert.deepEqual(await runRefNudges(rdeps, new Date(now + 20 * DAY_MS)), []);
  const r = sent[0]!.replies[0]!;
  assert.match(r.text, /не обязан/);
  const [remind, no] = r.buttons![0]!;
  assert.ok(remind && 'url' in remind);
  assert.ok(remind.url.includes(encodeURIComponent(PSY_REMINDER_MESSAGE)));
  assert.ok(no && 'data' in no);
  assert.match(texts(await handleCallback(deps, BigInt(CLIENT), no.data)), /Пушок рядом/);
});

test('психолог открыл ссылку — напоминание не предлагаем', async () => {
  const code = (await showPsy()).link.split('cl_')[1]!;
  await app.inject({ method: 'POST', url: '/api/guest/show-psy/sent', headers: as(CLIENT) });
  await handleStart(deps, BigInt(PSY), `cl_${code}`);
  const reply = async () => true;
  assert.deepEqual(
    await runRefNudges({ prisma, botUsername: 'b', reply }, new Date(Date.now() + 8 * DAY_MS)),
    [],
  );
});
