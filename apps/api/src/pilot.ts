// Шаг 23 (Ф7): пилотные условия. Принятые в пилот (решение команды, `launch accept`) получают
// все функции бесплатно и до N клиентов. Тарифов и оплаты пока нет — их решат отдельно.
import type { Psychologist, PrismaClient } from '@prisma/client';
import type { PsyPilotState } from '@psydog/shared';
import { HttpError } from './errors.js';
import { DAY_MS } from './lib/dates.js';

export const PILOT_ENDING_DAYS = 7;

export interface PilotConfig {
  pilotClientLimit: number;
  pilotEndsAt: string | null;
}

/** Дней до последнего дня пилота (в последний день — 0). */
export function daysUntil(endsAt: string, now: Date): number {
  const today = Date.parse(now.toISOString().slice(0, 10));
  return Math.round((Date.parse(endsAt) - today) / DAY_MS);
}

export async function pilotState(
  prisma: PrismaClient,
  psychologist: Psychologist,
  tgId: bigint,
  config: PilotConfig,
  now = new Date(),
): Promise<PsyPilotState> {
  const [lead, clients] = await Promise.all([
    prisma.lead.findUnique({ where: { tgId } }),
    prisma.client.count({ where: { psychologistId: psychologist.id } }),
  ]);
  const inPilot = lead?.pilotStatus === 'ACCEPTED';
  const left = inPilot && config.pilotEndsAt ? daysUntil(config.pilotEndsAt, now) : null;
  return {
    inPilot,
    clientLimit: inPilot ? config.pilotClientLimit : null,
    clients,
    endsAt: inPilot ? config.pilotEndsAt : null,
    endsInDays: left !== null && left >= 0 && left <= PILOT_ENDING_DAYS ? left : null,
    welcomed: Boolean(psychologist.pilotWelcomedAt),
  };
}

/**
 * Лимит пилота: клиенты плюс ещё не принятые приглашения. Текущие клиенты остаются при любом
 * решении — лимит только не даёт пригласить новых. Вне пилота лимита нет, пока нет тарифов.
 */
export async function assertCanInvite(
  prisma: PrismaClient,
  psychologist: Psychologist,
  tgId: bigint,
  config: PilotConfig,
) {
  const lead = await prisma.lead.findUnique({ where: { tgId } });
  if (lead?.pilotStatus !== 'ACCEPTED') return;
  const [clients, open] = await Promise.all([
    prisma.client.count({ where: { psychologistId: psychologist.id } }),
    prisma.invite.count({
      where: { psychologistId: psychologist.id, usedAt: null, expiresAt: { gt: new Date() } },
    }),
  ]);
  if (clients + open >= config.pilotClientLimit) throw new HttpError(409, 'client_limit');
}
