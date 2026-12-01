import { after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import {
  crisisReply,
  handleCallback,
  handleCrisis,
  handleStart,
  NUDGE_TEXT,
  parseSource,
  PSY_MESSAGE,
  runLeadNudges,
  type BotReply,
} from '../src/bot/funnel.js';
import { BOT_PROFILE } from '../src/bot/bot.js';
import { toMarkup } from '../src/bot/markup.js';
import { DAY_MS } from '../src/lib/dates.js';
import { formatReport, marketingReport } from '../src/report.js';
import { makeApp, prisma, psychologistAndClient, resetDb } from './helpers.js';

const deps = { prisma, botUsername: 'pushok_care_bot', webAppUrl: 'https://app.example' };
const TG = 900n;
const texts = (r: BotReply[]) => r.map((x) => x.text).join('\n');
const buttons = (r: BotReply[]) => r.flatMap((x) => x.buttons?.flat() ?? []);
const FORBIDDEN = /не забудь|пропустил|должен|имя|телефон|диагноз/i;

beforeEach(resetDb);
after(() => prisma.$disconnect());

test('метки источника: только известный формат', () => {
  for (const ok of ['ig_r01', 'ig_c03', 'ig_st', 'tg_ch', 'cl_7f3a9b2c', 'ref_maria']) {
    assert.equal(parseSource(ok), ok);
  }
  for (const bad of ['', 'ig_r1', 'inv_AbCdEf_123', 'cl_<script>', 'ig_st; drop', 'tg_chat']) {
    assert.equal(parseSource(bad), null);
  }
});

test('/start: приветствие, подарок, вопрос с тремя ветками; клавиатуры «Мне очень плохо» больше нет', async () => {
  const r = await handleStart(deps, TG, 'ig_r01');
  // Убираем старую постоянную кнопку у тех, кто её уже видел
  assert.ok(r.some((x) => x.removeKeyboard));
  assert.deepEqual(toMarkup(r[0]!), { remove_keyboard: true });
  assert.deepEqual(
    buttons(r).map((b) => b.text),
    ['Открыть практику', 'Есть', 'Пока нет', 'Я психолог'],
  );
  const gift = buttons(r)[0]!;
  assert.ok('webApp' in gift && gift.webApp === 'https://app.example?startapp=gift');
  assert.doesNotMatch(texts(r), FORBIDDEN);
  // Шаг 43: приветствие и подарок — с картинками из статики Mini App
  assert.equal(r[0]!.photo, 'hello');
  assert.equal(r[1]!.photo, 'gift');
  assert.equal(r[2]!.photo, undefined);
  const lead = await prisma.lead.findUniqueOrThrow({ where: { tgId: TG } });
  assert.equal(lead.source, 'ig_r01');
  assert.equal(lead.branch, null);
});

test('первая метка — навсегда, остальные копятся; ветку повторный /start не сбрасывает', async () => {
  await handleStart(deps, TG, '');
  await handleStart(deps, TG, 'ig_r01');
  await handleCallback(deps, TG, 'br:NO_PSY');
  const again = await handleStart(deps, TG, 'tg_ch');
  assert.match(texts(again), /Пока нет/);
  assert.deepEqual(
    buttons(again).map((b) => b.text),
    ['Изменить ответ'],
  );
  const lead = await prisma.lead.findUniqueOrThrow({
    where: { tgId: TG },
    include: { sources: { orderBy: { createdAt: 'asc' } } },
  });
  assert.equal(lead.source, 'ig_r01');
  assert.equal(lead.branch, 'NO_PSY');
  assert.deepEqual(
    lead.sources.map((s) => s.label),
    ['ig_r01', 'tg_ch'],
  );
});

test('«Есть»: готовое сообщение психологу со ссылкой cl_ без имени и кнопка «Переслать»', async () => {
  await handleStart(deps, TG, '');
  const r = await handleCallback(deps, TG, 'br:HAS_PSY');
  const lead = await prisma.lead.findUniqueOrThrow({ where: { tgId: TG } });
  assert.equal(lead.branch, 'HAS_PSY');
  const link = `https://t.me/pushok_care_bot?start=cl_${lead.refCode}`;
  assert.ok(texts(r).includes(PSY_MESSAGE));
  assert.ok(texts(r).includes(link));
  assert.equal(parseSource(`cl_${lead.refCode}`), `cl_${lead.refCode}`);
  const share = buttons(r).find((b) => b.text === 'Переслать психологу');
  assert.ok(share && 'url' in share);
  assert.ok(share.url.startsWith('https://t.me/share/url?url='));
  assert.ok(share.url.includes(encodeURIComponent(link)));
  assert.ok(buttons(r).some((b) => b.text === 'Изменить ответ'));
});

test('«Изменить ответ» снова задаёт вопрос, ветку можно поменять', async () => {
  await handleCallback(deps, TG, 'br:NO_PSY');
  const q = await handleCallback(deps, TG, 'br:change');
  assert.equal(buttons(q).length, 3);
  await handleCallback(deps, TG, 'br:HAS_PSY');
  const lead = await prisma.lead.findUniqueOrThrow({ where: { tgId: TG } });
  assert.equal(lead.branch, 'HAS_PSY');
});

test('«Я психолог»: кабинет сразу, анкета необязательная — три вопроса кнопками', async () => {
  const start = await handleCallback(deps, TG, 'br:PSYCHOLOGIST');
  const open = buttons(start).find((b) => b.text === 'Открыть кабинет');
  assert.ok(open && 'webApp' in open && open.webApp.endsWith('startapp=psy'));
  assert.doesNotMatch(texts(start), /пилот/i);
  assert.match(texts(start), /1 из 3/);
  assert.match(texts(await handleCallback(deps, TG, 'pf:0:schema')), /2 из 3/);
  assert.match(texts(await handleCallback(deps, TG, 'pf:1:5-15')), /3 из 3/);
  assert.match(texts(await handleCallback(deps, TG, 'pf:2:chat')), /Спасибо!/);
  const lead = await prisma.lead.findUniqueOrThrow({ where: { tgId: TG } });
  assert.equal(lead.psyMethod, 'Схема-терапия');
  assert.equal(lead.psyClients, '5-15');
  assert.equal(lead.psyHomework, 'В мессенджере');
  assert.ok(lead.psyFormAt);
  // Мусорные данные игнорируются
  assert.deepEqual(await handleCallback(deps, TG, 'pf:9:x'), []);
  assert.deepEqual(await handleCallback(deps, TG, 'pf:0:hack'), []);
  assert.deepEqual(await handleCallback(deps, TG, 'br:ADMIN'), []);
});

test('«Мне очень плохо» в боте: контакты помощи и событие', async () => {
  const r = await handleCrisis(deps, TG);
  assert.match(texts(r), /112/);
  assert.equal(r[0]!.text, crisisReply().text);
  assert.equal(await prisma.event.count({ where: { name: 'crisis_opened_from_bot' } }), 1);
});

test('сутки без ответа — одно «Пушок всё ещё здесь», больше не пишем', async () => {
  await handleStart(deps, TG, '');
  await handleStart(deps, 901n, '');
  await handleCallback(deps, 901n, 'br:NO_PSY'); // ответил — не напоминаем
  const sent: bigint[] = [];
  const send = async (tgId: bigint, text: string) => {
    assert.equal(text, NUDGE_TEXT);
    sent.push(tgId);
    return true;
  };
  const now = Date.now();
  assert.deepEqual(await runLeadNudges({ prisma, send }, new Date(now + DAY_MS / 2)), []);
  assert.deepEqual(await runLeadNudges({ prisma, send }, new Date(now + DAY_MS + 60_000)), [TG]);
  assert.deepEqual(await runLeadNudges({ prisma, send }, new Date(now + 3 * DAY_MS)), []);
  assert.deepEqual(sent, [TG]);
});

test('не напоминаем тем, кто уже пришёл в приложение', async () => {
  const app = makeApp();
  await psychologistAndClient(app, 100, 200);
  await handleStart(deps, 200n, '');
  const send = async () => true;
  assert.deepEqual(await runLeadNudges({ prisma, send }, new Date(Date.now() + 2 * DAY_MS)), []);
  await app.close();
});

test('отчёт: старты по меткам, ветки, психологи от клиентов и коллег', async () => {
  const app = makeApp();
  await handleStart(deps, 1n, 'ig_r01');
  await handleStart(deps, 2n, 'ig_r01');
  await handleStart(deps, 3n, '');
  await handleCallback(deps, 1n, 'br:HAS_PSY');
  await handleCallback(deps, 2n, 'br:NO_PSY');
  // Психолог пришёл по ссылке клиента
  await handleStart(deps, 100n, 'cl_7f3a9b2c');
  await psychologistAndClient(app, 100, 200);
  const r = await marketingReport(prisma, new Date(Date.now() + 1000));
  assert.deepEqual(r.startsBySource, { ig_r01: 2, direct: 1, cl_7f3a9b2c: 1 });
  assert.deepEqual(r.branches, { HAS_PSY: 1, NO_PSY: 1, PSYCHOLOGIST: 0 });
  assert.deepEqual(r.psychologists, { total: 1, fromClients: 1, fromColleagues: 0 });
  assert.equal(r.clientsJoined, 1);
  const text = formatReport(r);
  assert.match(text, /есть психолог: 1 \(50%\)/);
  assert.doesNotMatch(text, /\b(1|2|3|100|200)n\b/);
  await app.close();
});

test('картинка бота: файлом, повторно — по file_id; если не ушла — текст с кнопками', async () => {
  const { sendReply } = await import('../src/bot/markup.js');
  const { existsSync } = await import('node:fs');
  for (const n of ['hello', 'gift'])
    assert.ok(existsSync(new URL(`../assets/bot/${n}.jpg`, import.meta.url)));
  const calls: string[] = [];
  let fail = false;
  const api = {
    sendPhoto: async (_c: number, photo: unknown) => {
      calls.push(typeof photo === 'string' ? `photo:${photo}` : 'photo:file');
      if (fail) throw new Error('bad photo');
      return { photo: [{ file_id: 'small' }, { file_id: 'BIG' }] };
    },
    sendMessage: async (_c: number, text: string) => void calls.push(`text:${text}`),
  } as never;
  await sendReply(api, 1, { text: 'Привет', photo: 'hello' });
  await sendReply(api, 1, { text: 'Привет', photo: 'hello' });
  fail = true;
  await sendReply(api, 1, { text: 'Привет', photo: 'hello' }, () => undefined);
  assert.deepEqual(calls, ['photo:file', 'photo:BIG', 'photo:BIG', 'text:Привет']);
});

test('описание бота — для всех, не только по приглашению', () => {
  assert.doesNotMatch(BOT_PROFILE.description, /по приглашению/);
  assert.ok(BOT_PROFILE.description.length <= 512);
});

test('«Мне очень плохо», написанное боту, узнаётся в любом виде', async () => {
  const { CRISIS_RE } = await import('../src/bot/funnel.js');
  for (const t of [
    'Мне очень плохо',
    'мне очень плохо!',
    'МНЕ  ОЧЕНЬ ПЛОХО...',
    'кажется, мне очень плохо',
  ]) {
    assert.match(t, CRISIS_RE, t);
  }
  assert.doesNotMatch('мне плохо спалось', CRISIS_RE);
});
