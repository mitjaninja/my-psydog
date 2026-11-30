// Шаг 16 (Ф3): практика в подарок без приглашения. Ничего о состоянии не храним —
// только счётчик подарков на лиде (до трёх, не чаще раза в неделю), поэтому согласия не нужны.
import type { FastifyInstance } from 'fastify';
import type { Lead, PrismaClient } from '@prisma/client';
import { GIFT_LIMIT, GIFT_PRACTICE_ID, guestBranchBody, type GuestState } from '@psydog/shared';
import { ensureLead, selectBranch, track } from '../bot/funnel.js';
import { toPracticeDto } from '../client/practices.js';
import { HttpError } from '../errors.js';
import { DAY_MS } from '../lib/dates.js';
import type { Notifier } from '../notifier.js';

export const GIFT_EVERY_MS = 7 * DAY_MS;

export function giftAvailability(lead: Pick<Lead, 'giftsUsed' | 'lastGiftAt'>, now: Date) {
  const giftsLeft = Math.max(0, GIFT_LIMIT - lead.giftsUsed);
  const opensAt = lead.lastGiftAt ? new Date(lead.lastGiftAt.getTime() + GIFT_EVERY_MS) : null;
  const waiting = opensAt !== null && opensAt > now;
  return {
    giftsLeft,
    available: giftsLeft > 0 && !waiting,
    nextAt: giftsLeft > 0 && waiting ? opensAt : null,
  };
}

export function registerGuestRoutes(
  app: FastifyInstance,
  deps: { prisma: PrismaClient; notifier: Notifier; botUsername: string; webAppUrl: string },
) {
  const { prisma } = deps;

  async function state(tgId: bigint): Promise<GuestState> {
    const lead = await ensureLead(prisma, tgId);
    // Подарок — практика недели из бота (Ф8), если она была; иначе «10 минут радости»
    const weekly = lead.weeklyPracticeId
      ? await prisma.practice.findFirst({ where: { id: lead.weeklyPracticeId, isActive: true } })
      : null;
    const practice =
      weekly ?? (await prisma.practice.findUniqueOrThrow({ where: { id: GIFT_PRACTICE_ID } }));
    const a = giftAvailability(lead, new Date());
    return { practice: toPracticeDto(practice), ...a, nextAt: a.nextAt?.toISOString() ?? null };
  }

  app.get('/api/guest', async (request) => state(request.user.tgId));

  // «Давай» на экране знакомства
  app.post('/api/guest/open', async (request) => {
    await track(prisma, request.user.tgId, 'gift_opened');
    return state(request.user.tgId);
  });

  // «Готово»: засчитываем подарок. Заметки и отметки не принимаем и не храним.
  app.post('/api/guest/complete', async (request) => {
    const tgId = request.user.tgId;
    const lead = await ensureLead(prisma, tgId);
    const now = new Date();
    if (!giftAvailability(lead, now).available) throw new HttpError(409, 'gift_not_available');
    await prisma.lead.update({
      where: { tgId },
      data: { giftsUsed: { increment: 1 }, lastGiftAt: now },
    });
    await track(prisma, tgId, 'gift_completed');
    return state(tgId);
  });

  // Финал: три пути. Ответ ветки приходит в чат с ботом — там всё остальное (Ф4, Ф5, анкета).
  app.post('/api/guest/branch', async (request) => {
    const { branch } = guestBranchBody.parse(request.body);
    const tgId = request.user.tgId;
    const replies = await selectBranch(
      { prisma, botUsername: deps.botUsername, webAppUrl: deps.webAppUrl },
      tgId,
      branch,
    );
    await track(prisma, tgId, 'gift_branch_selected', { branch });
    const delivered = await deps.notifier.reply(tgId, replies);
    return { delivered };
  });
}
