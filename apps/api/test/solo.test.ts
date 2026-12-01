import { after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import type { ClientHomeResponse, MeResponse } from '@psydog/shared';
import { handleStart } from '../src/bot/funnel.js';
import { as, fakeNotifier, makeApp, prisma, psychologistWithInvite, resetDb } from './helpers.js';

const notifier = fakeNotifier();
const app = makeApp(notifier);
const deps = { prisma, botUsername: 'pushok_care_bot', webAppUrl: 'https://app.example' };
const SOLO = 800;
const PSY = 900;

beforeEach(async () => {
  notifier.sent.length = 0;
  notifier.replies.length = 0;
  await resetDb();
});
after(async () => {
  await app.close();
  await prisma.$disconnect();
});

const post = (tg: number, url: string, payload?: object) =>
  app.inject({ method: 'POST', url, headers: as(tg), ...(payload ? { payload } : {}) });
const me = async (tg: number) =>
  (await app.inject({ method: 'GET', url: '/api/me', headers: as(tg) })).json<MeResponse>();

async function soloOnboarded(tg = SOLO) {
  assert.equal((await post(tg, '/api/client/start-solo')).statusCode, 200);
  const r = await post(tg, '/api/client/onboarding', {
    consents: { dataProcessing: true, shareWithPsychologist: false, crisisNotify: false },
    reminderHour: 20,
  });
  assert.equal(r.statusCode, 200);
}

test('начать без психолога: роль клиента, онбординг без согласий про психолога', async () => {
  await soloOnboarded();
  const m = await me(SOLO);
  assert.equal(m.role, 'CLIENT');
  assert.equal(m.client?.hasPsychologist, false);
  assert.ok(m.client?.onboardedAt);
  const consents = await prisma.consent.findMany();
  assert.deepEqual(
    consents.map((c) => c.type),
    ['data_processing'],
  );
  // Повторно стартовать нельзя
  assert.equal((await post(SOLO, '/api/client/start-solo')).statusCode, 409);
});

test('без психолога всё работает: главный, чек-ин, практика; заметку показать некому', async () => {
  await soloOnboarded();
  const home = await app.inject({ method: 'GET', url: '/api/client/home', headers: as(SOLO) });
  assert.equal(home.statusCode, 200);
  assert.deepEqual(home.json<ClientHomeResponse>().assignments, []);
  const checkin = await post(SOLO, '/api/client/checkin', { mood: 'CALM', isHardDay: false });
  assert.equal(checkin.statusCode, 200);
  assert.ok(checkin.json<{ suggestedPractice: unknown }>().suggestedPractice);
  const done = await post(SOLO, '/api/client/completions', {
    practiceId: 'ten-min-joy',
    note: 'мне было хорошо',
    shareNote: true,
  });
  assert.equal(done.statusCode, 200);
  const c = await prisma.completion.findFirstOrThrow();
  assert.equal(c.shareNote, false);
});

test('«Мне очень плохо» без психолога: событие есть, уведомлять некого', async () => {
  await soloOnboarded();
  const r = await post(SOLO, '/api/client/crisis');
  assert.equal(r.statusCode, 200);
  assert.equal(await prisma.crisisEvent.count(), 1);
  assert.equal(notifier.sent.length, 0);
});

test('клиент с психологом по-прежнему обязан согласиться на сводку', async () => {
  const code = await psychologistWithInvite(app, PSY);
  await post(SOLO, `/api/invites/${code}/accept`);
  const r = await post(SOLO, '/api/client/onboarding', {
    consents: { dataProcessing: true, shareWithPsychologist: false, crisisNotify: false },
    reminderHour: null,
  });
  assert.equal(r.statusCode, 400);
});

test('подключить психолога позже: только с отдельным согласием, история остаётся', async () => {
  await soloOnboarded();
  await post(SOLO, '/api/client/checkin', { mood: 'JOYFUL', isHardDay: false });
  const code = await psychologistWithInvite(app, PSY, 'Новый клиент');
  // Без согласия — нельзя
  assert.equal((await post(SOLO, `/api/invites/${code}/accept`)).statusCode, 400);
  // До подключения психолог клиента не видит
  const before = await app.inject({ method: 'GET', url: '/api/p/clients', headers: as(PSY) });
  assert.deepEqual(before.json(), []);
  const ok = await post(SOLO, `/api/invites/${code}/accept`, { shareWithPsychologist: true });
  assert.equal(ok.statusCode, 200);
  const m = await me(SOLO);
  assert.equal(m.client?.hasPsychologist, true);
  const client = await prisma.client.findFirstOrThrow({ include: { consents: true } });
  assert.equal(client.alias, 'Новый клиент');
  assert.ok(client.consents.some((c) => c.type === 'share_with_psychologist'));
  assert.equal(await prisma.checkin.count({ where: { clientId: client.id } }), 1);
  const after = await app.inject({ method: 'GET', url: '/api/p/clients', headers: as(PSY) });
  assert.equal(after.json<unknown[]>().length, 1);
  // Второго психолога так не подключить
  const code2 = await psychologistWithInvite(app, PSY + 1);
  const again = await post(SOLO, `/api/invites/${code2}/accept`, { shareWithPsychologist: true });
  assert.equal(again.statusCode, 409);
});

test('«Покажи психологу» работает и для клиента без психолога', async () => {
  await soloOnboarded();
  const show = await app.inject({ method: 'GET', url: '/api/guest/show-psy', headers: as(SOLO) });
  const code = show.json<{ link: string }>().link.split('cl_')[1]!;
  await handleStart(deps, BigInt(PSY), `cl_${code}`);
  await post(PSY, '/api/psychologist/register', { displayName: 'Мария' });
  const refs = await app.inject({ method: 'GET', url: '/api/p/referrals', headers: as(PSY) });
  assert.deepEqual(refs.json(), [{ code }]);
  const inv = await post(PSY, `/api/p/referrals/${code}/invite`);
  assert.equal(inv.statusCode, 200);
  assert.equal(notifier.replies[0]!.tgId, BigInt(SOLO));
});
