import type { FastifyInstance } from 'fastify';
import type { PrismaClient } from '@prisma/client';
import { CONSENT_VERSION, onboardingBody, type ConsentType } from '@psydog/shared';
import { currentClient, requireNoRole } from '../auth/guards.js';
import { track } from '../bot/funnel.js';
import { HttpError } from '../errors.js';

export function registerOnboardingRoutes(app: FastifyInstance, deps: { prisma: PrismaClient }) {
  const { prisma } = deps;

  // Шаг 25: начать с Пушком без психолога. Дальше — обычный онбординг.
  app.post('/api/client/start-solo', async (request) => {
    requireNoRole(request);
    await prisma.$transaction([
      prisma.user.update({ where: { id: request.user.id }, data: { role: 'CLIENT' } }),
      prisma.client.create({ data: { userId: request.user.id } }),
    ]);
    await track(prisma, request.user.tgId, 'solo_started');
    return { ok: true };
  });

  app.post('/api/client/onboarding', async (request) => {
    const client = await currentClient(prisma, request);
    if (client.onboardedAt) throw new HttpError(409, 'already_onboarded');
    const body = onboardingBody.parse(request.body);

    // Шаг 25: согласия про психолога — только если психолог есть
    const types: ConsentType[] = ['data_processing'];
    if (client.psychologistId) {
      if (!body.consents.shareWithPsychologist) throw new HttpError(400, 'consent_required');
      types.push('share_with_psychologist');
      if (body.consents.crisisNotify) types.push('crisis_notify');
    }

    await prisma.$transaction([
      prisma.consent.createMany({
        data: types.map((type) => ({ clientId: client.id, type, version: CONSENT_VERSION })),
      }),
      prisma.client.update({
        where: { id: client.id },
        data: {
          reminderHour: body.reminderHour,
          ...(body.timezone ? { timezone: body.timezone } : {}),
          onboardedAt: new Date(),
        },
      }),
    ]);
    return { ok: true };
  });
}
