import { after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import type { ClientHomeResponse, ClientSettings, SurveyAnswerResponse } from '@psydog/shared';
import { DAY_MS } from '../src/lib/dates.js';
import { currentWave } from '../src/routes/survey.js';
import { consentedQuotes, marketingReport } from '../src/report.js';
import { decryptNote } from '../src/lib/notes.js';
import { as, config, makeApp, prisma, psychologistAndClient, resetDb } from './helpers.js';

const app = makeApp();
const PSY = 100;
const CL = 200;
let clientId = '';

beforeEach(async () => {
  await resetDb();
  const { client } = await psychologistAndClient(app, PSY, CL);
  clientId = client.id;
});
after(async () => {
  await app.close();
  await prisma.$disconnect();
});

const onboardedDaysAgo = (d: number) =>
  prisma.client.update({
    where: { id: clientId },
    data: { onboardedAt: new Date(Date.now() - d * DAY_MS) },
  });
const home = async () =>
  (
    await app.inject({ method: 'GET', url: '/api/client/home', headers: as(CL) })
  ).json<ClientHomeResponse>();
const post = (url: string, payload: object) =>
  app.inject({ method: 'POST', url, headers: as(CL), payload });

test('волна: 14-й и 28-й день; пропущенная 14-я не догоняет 28-ю', () => {
  assert.equal(currentWave(13), null);
  assert.equal(currentWave(14), 14);
  assert.equal(currentWave(27), 14);
  assert.equal(currentWave(28), 28);
  assert.equal(currentWave(40), 28);
});

test('карточка на главном с 14-го дня, не в трудный день', async () => {
  await onboardedDaysAgo(13);
  assert.equal((await home()).survey, null);
  await onboardedDaysAgo(14);
  assert.deepEqual((await home()).survey, { wave: 14 });
  assert.equal(await prisma.event.count({ where: { name: 'survey_shown' } }), 1);
  // Отметил «тяжело» — сегодня не спрашиваем
  await post('/api/client/checkin', { mood: 'HIDING', isHardDay: true });
  assert.equal((await home()).survey, null);
});

test('«Не сейчас»: через 3 дня снова, второй отказ закрывает', async () => {
  await onboardedDaysAgo(14);
  await home();
  const first = await post('/api/client/survey/snooze', { wave: 14 });
  assert.deepEqual(first.json(), { closed: false });
  assert.equal((await home()).survey, null);
  const s = await prisma.survey.findFirstOrThrow();
  await prisma.survey.update({
    where: { id: s.id },
    data: { snoozedUntil: new Date(Date.now() - 1000) },
  });
  assert.deepEqual((await home()).survey, { wave: 14 });
  assert.deepEqual((await post('/api/client/survey/snooze', { wave: 14 })).json(), {
    closed: true,
  });
  await prisma.survey.update({ where: { id: s.id }, data: { snoozedUntil: null } });
  assert.equal((await home()).survey, null);
  // 28-я волна — новая карточка
  await onboardedDaysAgo(28);
  assert.deepEqual((await home()).survey, { wave: 28 });
});

test('ответы: «часто» — сигнал, свободный ответ зашифрован, психолог ничего не видит', async () => {
  await onboardedDaysAgo(14);
  await home();
  const r = await post('/api/client/survey', {
    wave: 14,
    guilt: 'OFTEN',
    ease: 2,
    change: 'Хочется, чтобы Пушок реже спрашивал',
  });
  assert.equal(r.statusCode, 200);
  assert.deepEqual(r.json<SurveyAnswerResponse>(), { guiltOften: true, askQuote: true });
  assert.equal((await home()).survey, null);
  const row = await prisma.survey.findFirstOrThrow();
  assert.doesNotMatch(row.changeEnc!, /Пушок/);
  assert.equal(decryptNote(row.changeEnc!, config.notesKey), 'Хочется, чтобы Пушок реже спрашивал');
  assert.equal(await prisma.event.count({ where: { name: 'guilt_often' } }), 1);
  // События опроса — без Telegram ID
  assert.equal(
    await prisma.event.count({ where: { name: { startsWith: 'survey_' }, tgId: { not: null } } }),
    0,
  );
  // Повторно не ответить
  assert.equal(
    (await post('/api/client/survey', { wave: 14, guilt: 'NEVER', ease: 5 })).statusCode,
    409,
  );

  const summary = await app.inject({
    method: 'GET',
    url: `/api/p/clients/${clientId}/summary?days=30`,
    headers: as(PSY),
  });
  assert.equal(summary.statusCode, 200);
  assert.doesNotMatch(summary.body, /реже спрашивал|guilt|survey|OFTEN/i);

  const report = await marketingReport(prisma, new Date(Date.now() + 1000));
  assert.deepEqual(report.surveys, { completed: 1, guiltOften: 1 });
});

test('нельзя ответить на опрос, который не показывали; мусор — 400', async () => {
  assert.equal(
    (await post('/api/client/survey', { wave: 14, guilt: 'NEVER', ease: 3 })).statusCode,
    404,
  );
  await onboardedDaysAgo(14);
  await home();
  assert.equal(
    (await post('/api/client/survey', { wave: 14, guilt: 'NEVER', ease: 9 })).statusCode,
    400,
  );
  assert.equal(
    (await post('/api/client/survey', { wave: 7, guilt: 'NEVER', ease: 3 })).statusCode,
    400,
  );
});

test('цитата: только с согласием, по умолчанию нет; отзыв в настройках', async () => {
  await onboardedDaysAgo(14);
  await home();
  const r = await post('/api/client/survey', {
    wave: 14,
    guilt: 'NEVER',
    ease: 4,
    change: 'Ничего, мне хорошо',
  });
  assert.deepEqual(r.json(), { guiltOften: false, askQuote: true });
  const quotes = () => consentedQuotes(prisma, (e) => decryptNote(e, config.notesKey));
  assert.deepEqual(await quotes(), []);
  const settings = async () =>
    (
      await app.inject({ method: 'GET', url: '/api/client/settings', headers: as(CL) })
    ).json<ClientSettings>();
  assert.equal((await settings()).quoteConsent, false);

  await post('/api/client/survey/quote', { wave: 14, consent: true });
  assert.deepEqual(await quotes(), ['Ничего, мне хорошо']);
  assert.equal((await settings()).quoteConsent, true);

  await app.inject({ method: 'DELETE', url: '/api/client/survey/quote', headers: as(CL) });
  assert.deepEqual(await quotes(), []);
  assert.equal((await settings()).quoteConsent, false);
});

test('без свободного ответа экран согласия не нужен', async () => {
  await onboardedDaysAgo(14);
  await home();
  const r = await post('/api/client/survey', {
    wave: 14,
    guilt: 'SOMETIMES',
    ease: 3,
    change: '  ',
  });
  assert.deepEqual(r.json(), { guiltOften: false, askQuote: false });
});

test('«Удалить мои данные» удаляет и опросы, и след из бота', async () => {
  await onboardedDaysAgo(14);
  await home();
  await post('/api/client/survey', { wave: 14, guilt: 'NEVER', ease: 5 });
  await prisma.lead.create({ data: { tgId: BigInt(CL), refCode: 'abcd1234' } });
  await prisma.event.create({ data: { tgId: BigInt(CL), name: 'bot_start' } });
  const res = await app.inject({ method: 'DELETE', url: '/api/client/data', headers: as(CL) });
  assert.equal(res.statusCode, 200);
  assert.equal(await prisma.survey.count(), 0);
  assert.equal(await prisma.lead.count({ where: { tgId: BigInt(CL) } }), 0);
  assert.equal(await prisma.event.count({ where: { tgId: BigInt(CL) } }), 0);
});
