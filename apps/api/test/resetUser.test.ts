import { after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import { resetUser } from '../src/resetUser.js';
import { handleStart } from '../src/bot/funnel.js';
import {
  as,
  makeApp,
  prisma,
  psychologistAndClient,
  psychologistWithInvite,
  resetDb,
} from './helpers.js';

beforeEach(resetDb);
after(() => prisma.$disconnect());

test('сброс психолога: профиль, приглашения и след в боте удалены, клиенты остаются без психолога', async () => {
  const app = makeApp();
  await psychologistAndClient(app, 100, 200);
  await psychologistWithInvite(app, 100); // ещё одно неиспользованное приглашение
  await handleStart({ prisma, botUsername: 'b', webAppUrl: 'https://app.example' }, 100n, 'ig_r01');

  const r = await resetUser(prisma, 100n);
  assert.deepEqual(r, { found: true, role: 'PSYCHOLOGIST', detachedClients: 1, deletedInvites: 2 });
  assert.equal(await prisma.user.count({ where: { tgId: 100n } }), 0);
  assert.equal(await prisma.lead.count({ where: { tgId: 100n } }), 0);
  const client = await prisma.client.findFirstOrThrow({ where: { user: { tgId: 200n } } });
  assert.equal(client.psychologistId, null);

  // Следующий вход — как новый человек, без роли
  const me = await app.inject({ method: 'GET', url: '/api/me', headers: as(100) });
  assert.equal(me.json().role, null);
  await app.close();
});

test('сброс клиента удаляет всё о нём; неизвестный ID — без ошибки', async () => {
  const app = makeApp();
  await psychologistAndClient(app, 100, 200);
  const r = await resetUser(prisma, 200n);
  assert.equal(r.role, 'CLIENT');
  assert.equal(await prisma.client.count(), 0);
  assert.equal(await prisma.user.count({ where: { tgId: 200n } }), 0);
  assert.equal((await resetUser(prisma, 999n)).found, false);
  await app.close();
});
