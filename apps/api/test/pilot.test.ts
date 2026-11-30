import { after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import type { PsyPilotState } from '@psydog/shared';
import { buildApp } from '../src/app.js';
import { handleCallback, handleStart } from '../src/bot/funnel.js';
import { daysUntil } from '../src/pilot.js';
import { as, config, fakeNotifier, prisma, resetDb } from './helpers.js';

// Последний день пилота — через 5 дней
const endsAt = new Date(Date.now() + 5 * 86_400_000).toISOString().slice(0, 10);
const app = buildApp({
  config: { ...config, pilotClientLimit: 2, pilotEndsAt: endsAt },
  prisma,
  logger: false,
  notifier: fakeNotifier(),
});
const deps = { prisma, botUsername: 'pushok_care_bot', webAppUrl: 'https://app.example' };
const PSY = 700;

beforeEach(resetDb);
after(async () => {
  await app.close();
  await prisma.$disconnect();
});

async function register(tg: number) {
  await app.inject({
    method: 'POST',
    url: '/api/psychologist/register',
    headers: as(tg),
    payload: { displayName: 'Мария' },
  });
}
const pilot = async (tg: number) =>
  (await app.inject({ method: 'GET', url: '/api/p/pilot', headers: as(tg) })).json<PsyPilotState>();
const invite = (tg: number, alias = 'Клиент') =>
  app.inject({ method: 'POST', url: '/api/invites', headers: as(tg), payload: { alias } });

async function acceptedPsy(tg: number) {
  await handleStart(deps, BigInt(tg), '');
  await handleCallback(deps, BigInt(tg), 'br:PSYCHOLOGIST');
  for (const v of ['pf:0:cbt', 'pf:1:5-15', 'pf:2:doc']) await handleCallback(deps, BigInt(tg), v);
  await prisma.lead.update({ where: { tgId: BigInt(tg) }, data: { pilotStatus: 'ACCEPTED' } });
  await register(tg);
}

test('анкета: события «начал» и «отправил» заявку', async () => {
  await handleCallback(deps, 1n, 'br:PSYCHOLOGIST');
  for (const v of ['pf:0:cbt', 'pf:1:5-15', 'pf:2:doc']) await handleCallback(deps, 1n, v);
  assert.equal(await prisma.event.count({ where: { name: 'psy_application_started' } }), 1);
  assert.equal(await prisma.event.count({ where: { name: 'psy_application_sent' } }), 1);
});

test('в пилоте: лимит, дата окончания, «пилот заканчивается» за неделю', async () => {
  await acceptedPsy(PSY);
  const s = await pilot(PSY);
  assert.deepEqual(s, {
    inPilot: true,
    clientLimit: 2,
    clients: 0,
    endsAt,
    endsInDays: 5,
    welcomed: false,
  });
  await app.inject({ method: 'POST', url: '/api/p/pilot/welcomed', headers: as(PSY) });
  assert.equal((await pilot(PSY)).welcomed, true);
});

test('лимит пилота: клиенты плюс открытые приглашения; лишнее — 409', async () => {
  await acceptedPsy(PSY);
  assert.equal((await invite(PSY, 'А')).statusCode, 200);
  assert.equal((await invite(PSY, 'Б')).statusCode, 200);
  const third = await invite(PSY, 'В');
  assert.equal(third.statusCode, 409);
  assert.deepEqual(third.json(), { error: 'client_limit' });
});

test('лимит действует и на приглашение «Клиент, который позвал вас»', async () => {
  await acceptedPsy(PSY);
  await invite(PSY, 'А');
  await invite(PSY, 'Б');
  await handleStart(deps, 9n, '');
  const client = await prisma.lead.findUniqueOrThrow({ where: { tgId: 9n } });
  await handleStart(deps, BigInt(PSY), `cl_${client.refCode}`);
  const res = await app.inject({
    method: 'POST',
    url: `/api/p/referrals/${client.refCode}/invite`,
    headers: as(PSY),
  });
  assert.equal(res.statusCode, 409);
});

test('вне пилота — без лимита и без экранов пилота (тарифов пока нет)', async () => {
  await register(PSY);
  for (const a of ['А', 'Б', 'В']) assert.equal((await invite(PSY, a)).statusCode, 200);
  const s = await pilot(PSY);
  assert.equal(s.inPilot, false);
  assert.equal(s.clientLimit, null);
  assert.equal(s.endsInDays, null);
});

test('дни до конца пилота', () => {
  const now = new Date('2026-12-01T10:00:00Z');
  assert.equal(daysUntil('2026-12-08', now), 7);
  assert.equal(daysUntil('2026-12-01', now), 0);
  assert.equal(daysUntil('2026-11-30', now), -1);
});
