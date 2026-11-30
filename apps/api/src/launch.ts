// Шаг 19 (Ф6): день запуска. Каждого из листа ожидания ведём своей дорожкой, а не одной рассылкой.
// Один раз каждому, порциями (лимиты Телеграма), отписавшимся (/stop) — ничего.
import type { Lead, PrismaClient } from '@prisma/client';
import { NO_PSY_START, PILOT_START } from '@psydog/shared';
import { PSY_MESSAGE, shareUrl, track, type BotReply } from './bot/funnel.js';

export type LaunchSegment =
  | 'NOT_SENT_TO_PSY' // клиент с психологом, психолог ещё не подключился
  | 'PSY_CONNECTED' // психолог уже прислал приглашение — отдаём его сразу
  | 'NO_PSY' // без психолога
  | 'PILOT_ACCEPTED' // психолог принят в пилот
  | 'PILOT_QUEUED'; // психолог в очереди

export const SEGMENT_TITLE: Record<LaunchSegment, string> = {
  NOT_SENT_TO_PSY: 'Клиент, психолог не подключился',
  PSY_CONNECTED: 'Психолог подключился',
  NO_PSY: 'Без психолога',
  PILOT_ACCEPTED: 'Психолог в пилоте',
  PILOT_QUEUED: 'Психолог в очереди',
};

export interface LaunchContext {
  /** Telegram ID тех, у кого уже есть роль в приложении (клиент или кабинет психолога). */
  inApp: Set<bigint>;
  /** Действующее приглашение по ссылке cl_<refCode>, если психолог его уже прислал. */
  inviteByRef: Map<string, string>;
}

/** Дорожка человека в день запуска; null — не пишем (не ответил на вопрос, уже в приложении, /stop). */
export function launchSegment(lead: Lead, ctx: LaunchContext): LaunchSegment | null {
  if (lead.unsubscribedAt || ctx.inApp.has(lead.tgId)) return null;
  switch (lead.branch) {
    case 'HAS_PSY':
      return ctx.inviteByRef.has(lead.refCode) ? 'PSY_CONNECTED' : 'NOT_SENT_TO_PSY';
    case 'NO_PSY':
      return 'NO_PSY';
    case 'PSYCHOLOGIST':
      if (lead.pilotStatus === 'ACCEPTED') return 'PILOT_ACCEPTED';
      // Очередь — только тем, кто заполнил анкету или кого команда сама поставила в очередь
      return lead.pilotStatus === 'QUEUED' || lead.psyFormAt ? 'PILOT_QUEUED' : null;
    default:
      return null;
  }
}

/** Тексты — с канваса «Бот · день запуска, 5 вариантов». */
export function launchMessage(
  segment: LaunchSegment,
  lead: Lead,
  ctx: LaunchContext,
  links: { botUsername: string; webAppUrl: string },
): BotReply {
  switch (segment) {
    case 'NOT_SENT_TO_PSY': {
      const { link, share } = shareUrl(links.botUsername, lead.refCode);
      return {
        text: `Пушок родился! Перешли это своему психологу - он сможет пригласить тебя.\n\n${PSY_MESSAGE}\n${link}`,
        buttons: [[{ text: 'Переслать психологу', url: share }]],
      };
    }
    case 'PSY_CONNECTED':
      return {
        text: 'Пушок родился, и твой психолог уже здесь. Вот приглашение.',
        buttons: [
          [
            {
              text: 'Открыть приглашение',
              webApp: `${links.webAppUrl}?startapp=inv_${ctx.inviteByRef.get(lead.refCode)}`,
            },
          ],
        ],
      };
    case 'NO_PSY':
      return {
        text: 'Пушок родился. Пока он живёт только с психологами - вот что можно сделать сейчас.',
        buttons: [
          [{ text: 'Что можно сделать', webApp: `${links.webAppUrl}?startapp=${NO_PSY_START}` }],
        ],
      };
    case 'PILOT_ACCEPTED':
      return {
        text: 'Добро пожаловать в пилот! Кабинет открыт. Начнём с первого клиента?',
        buttons: [
          [{ text: 'Открыть кабинет', webApp: `${links.webAppUrl}?startapp=${PILOT_START}` }],
        ],
      };
    case 'PILOT_QUEUED':
      return {
        text: 'Мест в пилоте пока нет, вы в очереди. Напишем первыми, как только появится место.',
      };
  }
}

async function launchContext(prisma: PrismaClient, leads: Lead[]): Promise<LaunchContext> {
  const [users, invites] = await Promise.all([
    prisma.user.findMany({
      where: { tgId: { in: leads.map((l) => l.tgId) }, role: { not: null } },
      select: { tgId: true },
    }),
    prisma.invite.findMany({
      where: {
        refCode: { in: leads.map((l) => l.refCode) },
        usedAt: null,
        expiresAt: { gt: new Date() },
      },
      orderBy: { expiresAt: 'desc' },
    }),
  ]);
  const inviteByRef = new Map<string, string>();
  for (const i of invites)
    if (i.refCode && !inviteByRef.has(i.refCode)) inviteByRef.set(i.refCode, i.code);
  return { inApp: new Set(users.map((u) => u.tgId)), inviteByRef };
}

export interface LaunchDeps {
  prisma: PrismaClient;
  botUsername: string;
  webAppUrl: string;
  reply: (tgId: bigint, replies: BotReply[]) => Promise<boolean>;
  /** Пауза между порциями; в тестах — без ожидания. */
  sleep?: (ms: number) => Promise<void>;
}

// Телеграм: не больше ~30 сообщений в секунду всем вместе. Берём с запасом.
export const LAUNCH_BATCH = 20;
export const LAUNCH_PAUSE_MS = 1100;

/** Сколько человек в какой дорожке — без отправки. */
export async function launchPlan(prisma: PrismaClient) {
  const leads = await prisma.lead.findMany({ where: { launchSentAt: null } });
  const ctx = await launchContext(prisma, leads);
  const plan: Record<LaunchSegment, number> = {
    NOT_SENT_TO_PSY: 0,
    PSY_CONNECTED: 0,
    NO_PSY: 0,
    PILOT_ACCEPTED: 0,
    PILOT_QUEUED: 0,
  };
  for (const l of leads) {
    const s = launchSegment(l, ctx);
    if (s) plan[s] += 1;
  }
  return plan;
}

/** Рассылка дня запуска. Повторный запуск дошлёт только тем, кому ещё не отправили. */
export async function runLaunch(deps: LaunchDeps) {
  const { prisma } = deps;
  const sleep = deps.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  const leads = await prisma.lead.findMany({
    where: { launchSentAt: null },
    orderBy: { createdAt: 'asc' },
  });
  const ctx = await launchContext(prisma, leads);
  const queue = leads.flatMap((lead) => {
    const segment = launchSegment(lead, ctx);
    return segment ? [{ lead, segment }] : [];
  });

  const result = { sent: 0, failed: 0 };
  for (let i = 0; i < queue.length; i += LAUNCH_BATCH) {
    if (i > 0) await sleep(LAUNCH_PAUSE_MS);
    for (const { lead, segment } of queue.slice(i, i + LAUNCH_BATCH)) {
      const ok = await deps.reply(lead.tgId, [launchMessage(segment, lead, ctx, deps)]);
      // Не доставили (например, человек удалил чат) — тоже отмечаем, чтобы не долбить повторно
      await prisma.lead.update({ where: { tgId: lead.tgId }, data: { launchSentAt: new Date() } });
      await track(prisma, lead.tgId, 'launch_sent', { segment, delivered: ok });
      result[ok ? 'sent' : 'failed'] += 1;
    }
  }
  return result;
}

/**
 * Пилот сдвигается: одно честное сообщение с новой датой всем, кто ждёт запуска.
 * Второй перенос этим же людям не шлём — только одно сообщение.
 */
export async function runDelayNotice(deps: LaunchDeps, newDate: string) {
  const { prisma } = deps;
  const sleep = deps.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  const leads = await prisma.lead.findMany({
    where: { launchSentAt: null, delayNoticeAt: null, unsubscribedAt: null, branch: { not: null } },
  });
  const ctx = await launchContext(prisma, leads);
  const waiting = leads.filter((l) => launchSegment(l, ctx));
  const text =
    `Честно: запуск Пушка переносится на ${newDate}. Нам важно, чтобы всё работало бережно. ` +
    'Ты в списке - напишем в тот же день.';
  let sent = 0;
  for (let i = 0; i < waiting.length; i += LAUNCH_BATCH) {
    if (i > 0) await sleep(LAUNCH_PAUSE_MS);
    for (const lead of waiting.slice(i, i + LAUNCH_BATCH)) {
      await deps.reply(lead.tgId, [{ text }]);
      await prisma.lead.update({ where: { tgId: lead.tgId }, data: { delayNoticeAt: new Date() } });
      sent += 1;
    }
  }
  return { sent };
}
