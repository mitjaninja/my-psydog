import { after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { as, makeApp, prisma, psychologistAndClient, resetDb } from './helpers.js';

const app = makeApp();
beforeEach(resetDb);
after(async () => {
  await app.close();
  await prisma.$disconnect();
});

test('карточка настроения: события без Telegram ID, только из списка, только клиенту', async () => {
  await psychologistAndClient(app, 100, 200);
  const send = (tg: number, name: string) =>
    app.inject({ method: 'POST', url: '/api/client/events', headers: as(tg), payload: { name } });
  assert.equal((await send(200, 'mood_card_opened')).statusCode, 200);
  assert.equal((await send(200, 'mood_card_shared')).statusCode, 200);
  assert.equal((await send(200, 'guilt_often')).statusCode, 400);
  assert.equal((await send(100, 'mood_card_opened')).statusCode, 403);
  const events = await prisma.event.findMany({ where: { name: { startsWith: 'mood_card' } } });
  assert.equal(events.length, 2);
  assert.ok(events.every((e) => e.tgId === null));
});
