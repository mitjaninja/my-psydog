import { after, beforeEach, test } from 'node:test';
import assert from 'node:assert/strict';
import type { NoPsyState } from '@psydog/shared';
import { handleCallback, type BotReply } from '../src/bot/funnel.js';
import { marketingReport } from '../src/report.js';
import { as, makeApp, prisma, resetDb } from './helpers.js';

const app = makeApp();
const deps = { prisma, botUsername: 'pushok_care_bot', webAppUrl: 'https://app.example' };
const TG = 600;

beforeEach(resetDb);
after(async () => {
  await app.close();
  await prisma.$disconnect();
});

const buttons = (r: BotReply[]) => r.flatMap((x) => x.buttons?.flat() ?? []);

test('Mini App: «Встать в лист ожидания» — ветка «Пока нет», один раз, без сообщений в чат', async () => {
  const before = await app.inject({ method: 'GET', url: '/api/guest/no-psy', headers: as(TG) });
  assert.deepEqual(before.json(), { waitlistAt: null });
  const join = () => app.inject({ method: 'POST', url: '/api/guest/waitlist', headers: as(TG) });
  const s = (await join()).json<NoPsyState>();
  assert.ok(s.waitlistAt);
  assert.equal((await join()).json<NoPsyState>().waitlistAt, s.waitlistAt);
  const lead = await prisma.lead.findUniqueOrThrow({ where: { tgId: BigInt(TG) } });
  assert.equal(lead.branch, 'NO_PSY');
  assert.equal(await prisma.event.count({ where: { name: 'waitlist_joined_no_psy' } }), 1);
  const r = await marketingReport(prisma, new Date(Date.now() + 1000));
  assert.equal(r.waitlist, 1);
});

test('бот «Пока нет»: Пушок может жить и без психолога — «Познакомиться», «Как выбрать психолога»', async () => {
  const r = await handleCallback(deps, BigInt(TG), 'br:NO_PSY');
  const text = r.map((x) => x.text).join('\n');
  assert.match(text, /без психолога/);
  assert.match(text, /не заменяет терапию/);
  const solo = buttons(r).find((b) => b.text === 'Познакомиться с Пушком');
  assert.ok(solo && 'webApp' in solo && solo.webApp === 'https://app.example?startapp=solo');
  const guide = buttons(r).find((b) => b.text === 'Как выбрать психолога');
  assert.ok(guide && 'webApp' in guide && guide.webApp === 'https://app.example?startapp=nopsy');
  // Контакта Дианы в продукте нет
  assert.doesNotMatch(JSON.stringify(r), /diokzv|Диан/);
});

test('события экранов: только из списка', async () => {
  const ok = await app.inject({
    method: 'POST',
    url: '/api/guest/events',
    headers: as(TG),
    payload: { name: 'guide_opened' },
  });
  assert.equal(ok.statusCode, 200);
  const bad = await app.inject({
    method: 'POST',
    url: '/api/guest/events',
    headers: as(TG),
    payload: { name: 'diana_contact_clicked' },
  });
  assert.equal(bad.statusCode, 400);
  assert.equal(await prisma.event.count({ where: { name: 'guide_opened' } }), 1);
});
