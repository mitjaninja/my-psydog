import { after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import type { GuestState } from '@psydog/shared';
import { handleCallback, handleStart, runLeadNudges, type BotReply } from '../src/bot/funnel.js';
import { DAY_MS } from '../src/lib/dates.js';
import {
  handleIncomingText,
  handleWeeklyCallback,
  isWeeklySlot,
  runWeekly,
  weeklyDue,
  weeklyNeed,
} from '../src/weekly.js';
import { as, makeApp, prisma, psychologistAndClient, resetDb } from './helpers.js';

const app = makeApp();
const deps = { prisma, botUsername: 'pushok_care_bot', webAppUrl: 'https://app.example' };
// Среда, 2 декабря 2026, 12:05 по Москве = 09:05 UTC
const WED = new Date('2026-12-02T09:05:00Z');
let sent: { tgId: bigint; replies: BotReply[] }[] = [];
const wdeps = {
  prisma,
  webAppUrl: 'https://app.example',
  reply: async (tgId: bigint, replies: BotReply[]) => (sent.push({ tgId, replies }), true),
};

beforeEach(async () => {
  sent = [];
  await resetDb();
});
after(async () => {
  await app.close();
  await prisma.$disconnect();
});

async function lead(tg: number, daysAgo = 3) {
  await handleStart(deps, BigInt(tg), '');
  await prisma.lead.update({
    where: { tgId: BigInt(tg) },
    data: { createdAt: new Date(WED.getTime() - daysAgo * DAY_MS) },
  });
}
const buttons = (r: BotReply[]) => r.flatMap((x) => x.buttons?.flat() ?? []);

test('слот: только среда, 12 часов по Москве', () => {
  assert.equal(isWeeklySlot(WED), true);
  assert.equal(isWeeklySlot(new Date('2026-12-02T08:05:00Z')), false);
  assert.equal(isWeeklySlot(new Date('2026-12-03T09:05:00Z')), false);
});

test('тема недели — по кругу серии «Что нужно Пушку»', () => {
  assert.equal(weeklyNeed(new Date('2026-10-14T09:00:00Z')), 'SAFETY');
  assert.equal(weeklyNeed(new Date('2026-10-21T09:00:00Z')), 'AUTONOMY');
  assert.equal(weeklyNeed(new Date('2026-11-18T09:00:00Z')), 'SAFETY');
});

test('частота: раз в неделю, «реже» — раз в две, «не пиши» — никогда', () => {
  const ago = (d: number) => new Date(WED.getTime() - d * DAY_MS);
  assert.equal(weeklyDue({ weeklyFreq: 'WEEKLY', lastWeeklyAt: null }, WED), true);
  assert.equal(weeklyDue({ weeklyFreq: 'WEEKLY', lastWeeklyAt: ago(7) }, WED), true);
  assert.equal(weeklyDue({ weeklyFreq: 'BIWEEKLY', lastWeeklyAt: ago(7) }, WED), false);
  assert.equal(weeklyDue({ weeklyFreq: 'BIWEEKLY', lastWeeklyAt: ago(14) }, WED), true);
  assert.equal(weeklyDue({ weeklyFreq: 'OFF', lastWeeklyAt: null }, WED), false);
});

test('карточка: потребность, минуты, «Попробовать» в подарок и кнопки частоты', async () => {
  await lead(1);
  assert.deepEqual(await runWeekly(wdeps, WED), [1n]);
  const card = sent[0]!.replies[0]!;
  assert.match(card.text, / мин\n\n/);
  assert.deepEqual(
    buttons([card]).map((b) => b.text),
    ['Попробовать', 'Хорошо, пиши так же', 'Пиши реже', 'Не пиши'],
  );
  const tryBtn = buttons([card])[0]!;
  assert.ok('webApp' in tryBtn && tryBtn.webApp.endsWith('startapp=gift'));
  // Подарок в Mini App — та же практика недели
  const l = await prisma.lead.findUniqueOrThrow({ where: { tgId: 1n } });
  const guest = (
    await app.inject({ method: 'GET', url: '/api/guest', headers: as(1) })
  ).json<GuestState>();
  assert.equal(guest.practice.id, l.weeklyPracticeId);
  assert.notEqual(guest.practice.inputType, 'LIST');
  // Через час в ту же среду — не повторяем
  assert.deepEqual(await runWeekly(wdeps, new Date(WED.getTime() + 60_000)), []);
});

test('после трёх подарков «Попробовать» присылает текст практики в чат', async () => {
  await lead(1);
  await prisma.lead.update({ where: { tgId: 1n }, data: { giftsUsed: 3 } });
  await runWeekly(wdeps, WED);
  const tryBtn = buttons(sent[0]!.replies)[0]!;
  assert.ok('data' in tryBtn);
  const r = await handleWeeklyCallback(prisma, 1n, tryBtn.data);
  assert.match(r![0]!.text, /^.+\n\n1\. /);
  assert.equal(await prisma.event.count({ where: { name: 'weekly_opened' } }), 1);
  assert.deepEqual(await handleWeeklyCallback(prisma, 1n, 'wk:steps:nope'), []);
});

test('кому не пишем: только что пришёл, психолог, уже в приложении, /stop, «Не пиши»', async () => {
  await lead(1, 0.5); // меньше суток
  await lead(2);
  await handleCallback(deps, 2n, 'br:PSYCHOLOGIST');
  await psychologistAndClient(app, 100, 200);
  await lead(200);
  await lead(3);
  await prisma.lead.update({ where: { tgId: 3n }, data: { unsubscribedAt: new Date() } });
  await lead(4);
  await handleWeeklyCallback(prisma, 4n, 'wk:off');
  await lead(5);
  assert.deepEqual(await runWeekly(wdeps, WED), [5n]);
});

test('«Не пиши»: без упрёка, без напоминаний; написал сам — снова по средам', async () => {
  await lead(4);
  const r = await handleWeeklyCallback(prisma, 4n, 'wk:off');
  assert.equal(
    r![0]!.text,
    'Понял! Пушок будет тихонько ждать. Если захочешь вернуться, просто напиши мне.',
  );
  const nudged: bigint[] = [];
  await runLeadNudges(
    { prisma, send: async (t) => (nudged.push(t), true) },
    new Date(WED.getTime() + DAY_MS),
  );
  assert.deepEqual(nudged, []);
  const back = await handleIncomingText(prisma, 4n);
  assert.match(back[0]!.text, /по средам/);
  assert.equal((await prisma.lead.findUniqueOrThrow({ where: { tgId: 4n } })).weeklyFreq, 'WEEKLY');
  // Остальным на обычный текст бот молчит
  assert.deepEqual(await handleIncomingText(prisma, 4n), []);
});

test('«Пиши реже»: следующая карточка через две недели', async () => {
  await lead(1);
  await runWeekly(wdeps, WED);
  await handleWeeklyCallback(prisma, 1n, 'wk:less');
  sent = [];
  assert.deepEqual(await runWeekly(wdeps, new Date(WED.getTime() + 7 * DAY_MS)), []);
  assert.deepEqual(await runWeekly(wdeps, new Date(WED.getTime() + 14 * DAY_MS)), [1n]);
});
