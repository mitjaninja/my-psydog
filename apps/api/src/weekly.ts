// Шаг 21 (Ф8): практика недели до регистрации. Одна карточка в неделю держит контакт и не раздражает.
// По средам в 12:00 по Москве (часового пояса человека в боте мы не знаем). Частоту выбирает человек.
import type { Lead, Practice, PrismaClient } from '@prisma/client';
import { GIFT_LIMIT, GIFT_START, NEED_IDS, NEEDS, type Need } from '@psydog/shared';
import { track, type BotReply } from './bot/funnel.js';
import { DAY_MS, localDateString, localHour } from './lib/dates.js';

export const WEEKLY_TZ = 'Europe/Moscow';
export const WEEKLY_HOUR = 12;
const WEDNESDAY = 3;
/** С этой недели серия «Что нужно Пушку» идёт по кругу: безопасность, самостоятельность, чувства, игра, границы. */
export const WEEKLY_SERIES_START = '2026-10-14';

/** Тема недели — вслед за серией роликов. Неделя считается от среды начала серии. */
export function weekIndex(now: Date): number {
  const today = Date.parse(localDateString(WEEKLY_TZ, now));
  return Math.floor((today - Date.parse(WEEKLY_SERIES_START)) / (7 * DAY_MS));
}

export function weeklyNeed(now: Date): Need {
  const i = weekIndex(now);
  return NEED_IDS[((i % NEED_IDS.length) + NEED_IDS.length) % NEED_IDS.length]!;
}

/** Практика недели: без полей-списков (гостю нечего заполнять), по кругу внутри темы. */
export function pickWeeklyPractice(practices: Practice[], now: Date): Practice | null {
  const need = weeklyNeed(now);
  const pool = practices
    .filter((p) => p.isActive && p.need === need && p.inputType !== 'LIST')
    .sort((a, b) => a.id.localeCompare(b.id));
  if (!pool.length) return null;
  const round = Math.floor(weekIndex(now) / NEED_IDS.length);
  return pool[((round % pool.length) + pool.length) % pool.length]!;
}

/** Среда, 12:00 по Москве. */
export function isWeeklySlot(now: Date): boolean {
  const day = new Date(`${localDateString(WEEKLY_TZ, now)}T12:00:00Z`).getUTCDay();
  return day === WEDNESDAY && localHour(WEEKLY_TZ, now) === WEEKLY_HOUR;
}

/** Пора ли этому человеку: раз в неделю или раз в две; «Не пиши» — никогда. */
export function weeklyDue(lead: Pick<Lead, 'weeklyFreq' | 'lastWeeklyAt'>, now: Date): boolean {
  if (lead.weeklyFreq === 'OFF') return false;
  if (!lead.lastWeeklyAt) return true;
  const days = (now.getTime() - lead.lastWeeklyAt.getTime()) / DAY_MS;
  return lead.weeklyFreq === 'BIWEEKLY' ? days >= 13 : days >= 6;
}

export const FREQUENCY_BUTTONS = [
  [{ text: 'Хорошо, пиши так же', data: 'wk:same' }],
  [
    { text: 'Пиши реже', data: 'wk:less' },
    { text: 'Не пиши', data: 'wk:off' },
  ],
];

/** Карточка: потребность, минуты, название, одно предложение; «Попробовать» и выбор частоты. */
export function weeklyCard(
  practice: Practice,
  lead: Pick<Lead, 'giftsUsed'>,
  webAppUrl: string,
): BotReply {
  // До трёх раз — подарочная практика в Mini App (Ф3), потом — текст практики прямо в чате
  const tryButton =
    lead.giftsUsed < GIFT_LIMIT
      ? { text: 'Попробовать', webApp: `${webAppUrl}?startapp=${GIFT_START}` }
      : { text: 'Попробовать', data: `wk:steps:${practice.id}` };
  return {
    text:
      `${NEEDS[practice.need].short} · ${practice.durationMin} мин\n\n` +
      `${practice.title}\n${practice.summary}`,
    buttons: [[tryButton], ...FREQUENCY_BUTTONS],
  };
}

export function practiceSteps(practice: Practice): BotReply {
  const steps = (practice.steps as string[]).map((s, i) => `${i + 1}. ${s}`).join('\n');
  return { text: `${practice.title}\n\n${steps}\n\nПушок рядом, пока ты пробуешь.` };
}

/**
 * Раз в час (сработает только в среду в 12:00 по Москве): практика недели всем, кто ещё не в приложении,
 * не отписался (/stop, «Не пиши») и не психолог.
 */
export async function runWeekly(
  deps: {
    prisma: PrismaClient;
    webAppUrl: string;
    reply: (tgId: bigint, replies: BotReply[]) => Promise<boolean>;
  },
  now = new Date(),
) {
  const { prisma } = deps;
  if (!isWeeklySlot(now)) return [];
  const practice = pickWeeklyPractice(await prisma.practice.findMany(), now);
  if (!practice) return [];
  const leads = await prisma.lead.findMany({
    where: {
      unsubscribedAt: null,
      weeklyFreq: { not: 'OFF' },
      OR: [{ branch: null }, { branch: { not: 'PSYCHOLOGIST' } }],
      // Только что пришёл — первое письмо не раньше чем через сутки
      createdAt: { lte: new Date(now.getTime() - DAY_MS) },
    },
  });
  const inApp = new Set(
    (
      await prisma.user.findMany({
        where: { tgId: { in: leads.map((l) => l.tgId) }, role: { not: null } },
        select: { tgId: true },
      })
    ).map((u) => u.tgId),
  );
  const sent: bigint[] = [];
  for (const lead of leads) {
    if (inApp.has(lead.tgId) || !weeklyDue(lead, now)) continue;
    await prisma.lead.update({
      where: { tgId: lead.tgId },
      data: { lastWeeklyAt: now, weeklyPracticeId: practice.id },
    });
    await deps.reply(lead.tgId, [weeklyCard(practice, lead, deps.webAppUrl)]);
    await track(prisma, lead.tgId, 'weekly_sent', { practice: practice.id });
    sent.push(lead.tgId);
  }
  return sent;
}

/** Кнопки под карточкой: частота и текст практики в чате. Неизвестное — null. */
export async function handleWeeklyCallback(
  prisma: PrismaClient,
  tgId: bigint,
  data: string,
): Promise<BotReply[] | null> {
  const freq = { 'wk:same': 'WEEKLY', 'wk:less': 'BIWEEKLY', 'wk:off': 'OFF' } as const;
  if (data in freq) {
    const weeklyFreq = freq[data as keyof typeof freq];
    await prisma.lead.update({ where: { tgId }, data: { weeklyFreq } });
    await track(prisma, tgId, 'frequency_changed', { weeklyFreq });
    if (weeklyFreq === 'OFF') await track(prisma, tgId, 'unsubscribed', { from: 'weekly' });
    const text = {
      WEEKLY: 'Хорошо! Пушок напишет в следующую среду.',
      BIWEEKLY: 'Хорошо, буду писать раз в две недели.',
      OFF: 'Понял! Пушок будет тихонько ждать. Если захочешь вернуться, просто напиши мне.',
    }[weeklyFreq];
    return [{ text }];
  }
  const steps = /^wk:steps:([a-z0-9-]{1,64})$/.exec(data);
  if (steps) {
    const practice = await prisma.practice.findUnique({ where: { id: steps[1] } });
    if (!practice?.isActive) return [];
    await track(prisma, tgId, 'weekly_opened', { practice: practice.id });
    return [practiceSteps(practice)];
  }
  return null;
}

/** «Не пиши», а потом человек сам написал — значит, можно снова раз в неделю. */
export async function handleIncomingText(prisma: PrismaClient, tgId: bigint): Promise<BotReply[]> {
  const lead = await prisma.lead.findUnique({ where: { tgId } });
  if (lead?.weeklyFreq !== 'OFF') return [];
  await prisma.lead.update({ where: { tgId }, data: { weeklyFreq: 'WEEKLY' } });
  await track(prisma, tgId, 'frequency_changed', { weeklyFreq: 'WEEKLY', from: 'message' });
  return [{ text: 'Ура, Пушок снова рядом! Буду присылать одну практику по средам.' }];
}
