import Fastify from 'fastify';
import type { PrismaClient } from '@prisma/client';
import type { HealthResponse } from '@psydog/shared';
import type { Config } from './config.js';
import { registerAuth } from './auth/plugin.js';
import { registerErrorHandler } from './errors.js';
import { registerMeRoutes } from './routes/me.js';
import { registerInviteRoutes } from './routes/invites.js';
import { registerOnboardingRoutes } from './routes/onboarding.js';
import { registerPracticeRoutes } from './routes/practices.js';
import { registerClientRoutes, type ClientRouteDeps } from './routes/client.js';
import { registerCrisisRoutes } from './routes/crisis.js';
import { registerPsychologistRoutes } from './routes/psychologist.js';
import { registerGuestRoutes } from './routes/guest.js';
import { registerReferralRoutes } from './routes/referrals.js';
import { registerNoPsyRoutes } from './routes/noPsy.js';
import { registerSurveyRoutes } from './routes/survey.js';
import { hasCrisisKeywords } from './crisis/keywords.js';
import { recordCrisis } from './crisis/service.js';
import type { Notifier } from './notifier.js';

export function buildApp(deps: {
  config: Config;
  prisma: PrismaClient;
  logger?: boolean;
  rng?: ClientRouteDeps['rng'];
  notifier: Notifier;
}) {
  const app = Fastify({ logger: deps.logger ?? true });
  const { prisma, config, notifier } = deps;

  registerErrorHandler(app);
  registerAuth(app, { prisma, botToken: config.botToken, isDev: config.isDev });

  app.get('/api/health', async (): Promise<HealthResponse> => ({ ok: true }));
  registerMeRoutes(app, { prisma });
  const pilot = { pilotClientLimit: config.pilotClientLimit, pilotEndsAt: config.pilotEndsAt };
  registerInviteRoutes(app, { prisma, botUsername: config.botUsername, pilot });
  registerOnboardingRoutes(app, { prisma });
  const botDeps = {
    prisma,
    notifier,
    botUsername: config.botUsername,
    webAppUrl: config.webAppUrl,
  };
  registerGuestRoutes(app, botDeps);
  registerReferralRoutes(app, { ...botDeps, pilot });
  registerNoPsyRoutes(app, { prisma });
  registerSurveyRoutes(app, { prisma, notesKey: config.notesKey });
  registerPracticeRoutes(app, { prisma });
  registerClientRoutes(app, {
    prisma,
    notesKey: config.notesKey,
    rng: deps.rng,
    // Ключевые слова в заметке → CrisisEvent(keyword) и кризисный экран у клиента
    afterCompletion: async (client, note) => {
      if (!hasCrisisKeywords(note)) return false;
      await recordCrisis({ prisma, notifier }, client, 'keyword');
      return true;
    },
  });
  registerCrisisRoutes(app, { prisma, notifier });
  registerPsychologistRoutes(app, { prisma, notesKey: config.notesKey, pilot });

  return app;
}
