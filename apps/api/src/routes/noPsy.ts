// Шаг 18 (Ф5): «Психолога пока нет». Продукт без психолога не работает, но человека не бросаем:
// лист ожидания, «Как выбрать психолога», позже — каталог. Контакта Дианы в продукте нет.
import type { FastifyInstance } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import { noPsyEventBody, type NoPsyState } from '@psydog/shared';
import { ensureLead, joinWaitlistFromApp, track } from '../bot/funnel.js';

export function registerNoPsyRoutes(app: FastifyInstance, deps: { prisma: PrismaClient }) {
  const { prisma } = deps;

  const state = async (tgId: bigint): Promise<NoPsyState> => {
    const lead = await ensureLead(prisma, tgId);
    return { waitlistAt: lead.waitlistAt?.toISOString() ?? null };
  };

  app.get('/api/guest/no-psy', async (request) => state(request.user.tgId));

  app.post('/api/guest/waitlist', async (request) => {
    await joinWaitlistFromApp(prisma, request.user.tgId);
    return state(request.user.tgId);
  });

  app.post('/api/guest/events', async (request) => {
    const { name } = noPsyEventBody.parse(request.body);
    await track(prisma, request.user.tgId, name);
    return { ok: true };
  });
}
