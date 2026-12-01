// Шаг 17 (Ф4): «Покажи психологу». Клиент отправляет психологу ссылку cl_<код> (имени в ней нет),
// психолог открывает её, заводит кабинет и одной кнопкой шлёт приглашение клиенту прямо в бот.
// Пока клиент не принял приглашение и не дал согласий, психолог не видит ничего.
import type { FastifyInstance } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import { CLIENT_REF_PREFIX, type PsyReferral, type ShowPsyResponse } from '@psydog/shared';
import { currentPsychologist } from '../auth/guards.js';
import { ensureLead, markSentToPsy, PSY_MESSAGE, shareUrl, track } from '../bot/funnel.js';
import { HttpError } from '../errors.js';
import type { Notifier } from '../notifier.js';
import { generateInviteCode, INVITE_TTL_DAYS } from './invites.js';
import { DAY_MS } from '../lib/dates.js';

export const REFERRAL_ALIAS = 'Позвал(а) вас по ссылке';
export const PSY_CONNECTED_TEXT =
  'Твой психолог подключился! Он пригласил тебя - можно познакомиться с Пушком по-настоящему.';

export function registerReferralRoutes(
  app: FastifyInstance,
  deps: {
    prisma: PrismaClient;
    notifier: Notifier;
    botUsername: string;
    webAppUrl: string;
  },
) {
  const { prisma } = deps;

  // --- Клиент ---

  app.get('/api/guest/show-psy', async (request): Promise<ShowPsyResponse> => {
    const lead = await ensureLead(prisma, request.user.tgId);
    return { link: shareUrl(deps.botUsername, lead.refCode).link, message: PSY_MESSAGE };
  });

  // Клиент открыл «Поделиться» Телеграма — дальше ждём психолога
  app.post('/api/guest/show-psy/sent', async (request) => {
    await markSentToPsy(prisma, request.user.tgId);
    return { ok: true };
  });

  // --- Психолог ---

  /** Ссылки cl_, которые открыл этот психолог, — по клиентам, ещё не пришедшим в приложение. */
  async function pendingReferrals(psyTgId: bigint, psychologistId: string) {
    const opened = await prisma.leadSource.findMany({
      where: { tgId: psyTgId, label: { startsWith: CLIENT_REF_PREFIX } },
      orderBy: { createdAt: 'asc' },
    });
    const codes = [...new Set(opened.map((s) => s.label.slice(CLIENT_REF_PREFIX.length)))];
    if (!codes.length) return [];
    const [leads, invited] = await Promise.all([
      prisma.lead.findMany({ where: { refCode: { in: codes }, tgId: { not: psyTgId } } }),
      prisma.invite.findMany({ where: { psychologistId, refCode: { in: codes } } }),
    ]);
    // Уже связан с психологом или сам психолог — карточки нет. Клиент без психолога (шаг 25) — есть.
    const clients = new Set(
      (
        await prisma.user.findMany({
          where: {
            tgId: { in: leads.map((l) => l.tgId) },
            OR: [
              { role: 'PSYCHOLOGIST' },
              { role: 'CLIENT', client: { psychologistId: { not: null } } },
            ],
          },
          select: { tgId: true },
        })
      ).map((u) => u.tgId),
    );
    const invitedCodes = new Set(invited.map((i) => i.refCode));
    return leads.filter((l) => !clients.has(l.tgId) && !invitedCodes.has(l.refCode));
  }

  app.get('/api/p/referrals', async (request): Promise<PsyReferral[]> => {
    const psychologist = await currentPsychologist(prisma, request);
    const leads = await pendingReferrals(request.user.tgId, psychologist.id);
    return leads.map((l) => ({ code: l.refCode }));
  });

  app.post<{ Params: { code: string } }>('/api/p/referrals/:code/invite', async (request) => {
    const psychologist = await currentPsychologist(prisma, request);
    const leads = await pendingReferrals(request.user.tgId, psychologist.id);
    const lead = leads.find((l) => l.refCode === request.params.code);
    if (!lead) throw new HttpError(404, 'referral_not_found');

    const invite = await prisma.invite.create({
      data: {
        code: generateInviteCode(),
        psychologistId: psychologist.id,
        alias: REFERRAL_ALIAS,
        refCode: lead.refCode,
        expiresAt: new Date(Date.now() + INVITE_TTL_DAYS * DAY_MS),
      },
    });
    await track(prisma, request.user.tgId, 'client_ref_invite_sent');
    const delivered = await deps.notifier.reply(lead.tgId, [
      {
        text: PSY_CONNECTED_TEXT,
        buttons: [
          [
            {
              text: 'Открыть приглашение',
              webApp: `${deps.webAppUrl}?startapp=inv_${invite.code}`,
            },
          ],
        ],
      },
    ]);
    return { delivered };
  });
}
