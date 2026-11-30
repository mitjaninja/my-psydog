import { after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import type { GuestState } from '@psydog/shared';
import { DAY_MS } from '../src/lib/dates.js';
import { giftAvailability } from '../src/routes/guest.js';
import { runLeadNudges } from '../src/bot/funnel.js';
import { as, fakeNotifier, makeApp, prisma, resetDb } from './helpers.js';

const notifier = fakeNotifier();
const app = makeApp(notifier);
const GUEST = 300;

beforeEach(async () => {
  notifier.sent.length = 0;
  notifier.replies.length = 0;
  await resetDb();
});
after(async () => {
  await app.close();
  await prisma.$disconnect();
});

const get = async () =>
  (await app.inject({ method: 'GET', url: '/api/guest', headers: as(GUEST) })).json<GuestState>();
const complete = () =>
  app.inject({ method: 'POST', url: '/api/guest/complete', headers: as(GUEST) });

test('подарок: практика «10 минут радости», три подарка', async () => {
  const s = await get();
  assert.equal(s.practice.id, 'ten-min-joy');
  assert.equal(s.practice.inputType, 'TIMER');
  assert.deepEqual([s.giftsLeft, s.available, s.nextAt], [3, true, null]);
});

test('после практики: подарков меньше, следующий — через неделю; ничего о состоянии не храним', async () => {
  const res = await complete();
  assert.equal(res.statusCode, 200);
  const s = res.json<GuestState>();
  assert.equal(s.giftsLeft, 2);
  assert.equal(s.available, false);
  assert.ok(s.nextAt);
  assert.equal((await complete()).statusCode, 409);
  // Никаких клиентов, отметок, заметок и роли
  assert.equal(await prisma.client.count(), 0);
  assert.equal(await prisma.completion.count(), 0);
  assert.equal(await prisma.checkin.count(), 0);
  const user = await prisma.user.findUniqueOrThrow({ where: { tgId: BigInt(GUEST) } });
  assert.equal(user.role, null);
  assert.equal(await prisma.event.count({ where: { name: 'gift_completed' } }), 1);
});

test('не больше трёх подарков, по одному в неделю', () => {
  const now = new Date('2026-12-01T10:00:00Z');
  const ago = (days: number) => new Date(now.getTime() - days * DAY_MS);
  assert.deepEqual(giftAvailability({ giftsUsed: 0, lastGiftAt: null }, now), {
    giftsLeft: 3,
    available: true,
    nextAt: null,
  });
  assert.equal(giftAvailability({ giftsUsed: 1, lastGiftAt: ago(6) }, now).available, false);
  assert.equal(giftAvailability({ giftsUsed: 1, lastGiftAt: ago(7) }, now).available, true);
  const done = giftAvailability({ giftsUsed: 3, lastGiftAt: ago(30) }, now);
  assert.deepEqual(done, { giftsLeft: 0, available: false, nextAt: null });
});

test('финал: выбранный путь продолжается в чате с ботом', async () => {
  const res = await app.inject({
    method: 'POST',
    url: '/api/guest/branch',
    headers: as(GUEST),
    payload: { branch: 'HAS_PSY' },
  });
  assert.equal(res.statusCode, 200);
  assert.equal(notifier.replies.length, 1);
  assert.equal(notifier.replies[0]!.tgId, BigInt(GUEST));
  const text = notifier.replies[0]!.replies.map((r) => r.text).join('\n');
  assert.match(text, /start=cl_[a-f0-9]{8}/);
  const lead = await prisma.lead.findUniqueOrThrow({ where: { tgId: BigInt(GUEST) } });
  assert.equal(lead.branch, 'HAS_PSY');
  assert.equal(await prisma.event.count({ where: { name: 'gift_branch_selected' } }), 1);

  const bad = await app.inject({
    method: 'POST',
    url: '/api/guest/branch',
    headers: as(GUEST),
    payload: { branch: 'ADMIN' },
  });
  assert.equal(bad.statusCode, 400);
});

test('гость в Mini App без ветки всё равно получает одно «Пушок всё ещё здесь»', async () => {
  await get();
  const sent: bigint[] = [];
  const send = async (tgId: bigint) => (sent.push(tgId), true);
  await runLeadNudges({ prisma, send }, new Date(Date.now() + 2 * DAY_MS));
  assert.deepEqual(sent, [BigInt(GUEST)]);
});
