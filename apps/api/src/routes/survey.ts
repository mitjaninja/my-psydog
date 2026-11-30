// Шаг 20 (Ф10): опрос пилота. На 14-й и 28-й день после знакомства — карточка на главном.
// Не во время практики (только главный) и не после отметки «тяжело». «Не сейчас» — через 3 дня,
// второй отказ закрывает. Ответы психолог не видит; цитата — только с отдельного согласия.
import type { FastifyInstance } from 'fastify';
import type { Client, PrismaClient } from '@prisma/client';
import {
  surveyAnswerBody,
  surveyQuoteBody,
  surveyWaveBody,
  type SurveyAnswerResponse,
  type SurveyWave,
} from '@psydog/shared';
import { currentClient } from '../auth/guards.js';
import { track } from '../bot/funnel.js';
import { HttpError } from '../errors.js';
import { DAY_MS, localDate, localDateString } from '../lib/dates.js';
import { encryptNote } from '../lib/notes.js';

export const SURVEY_SNOOZE_MS = 3 * DAY_MS;

/** День после знакомства: в день онбординга — 0. */
export function daysSinceOnboarding(client: Pick<Client, 'onboardedAt' | 'timezone'>, now: Date) {
  if (!client.onboardedAt) return -1;
  const today = Date.parse(localDateString(client.timezone, now));
  const start = Date.parse(localDateString(client.timezone, client.onboardedAt));
  return Math.round((today - start) / DAY_MS);
}

/** Какая волна сейчас актуальна: пропущенная 14-я не догоняет 28-ю. */
export function currentWave(days: number): SurveyWave | null {
  if (days >= 28) return 28;
  if (days >= 14) return 14;
  return null;
}

/** Показывать ли карточку опроса на главном сейчас. Отмечает первый показ (survey_shown). */
export async function dueSurvey(
  prisma: PrismaClient,
  client: Client,
  now = new Date(),
): Promise<{ wave: SurveyWave } | null> {
  const wave = currentWave(daysSinceOnboarding(client, now));
  if (!wave) return null;
  // Не после отметки «тяжело»: сегодня трудный день — не спрашиваем
  const checkin = await prisma.checkin.findUnique({
    where: { clientId_date: { clientId: client.id, date: localDate(client.timezone, now) } },
  });
  if (checkin?.isHardDay) return null;
  const survey = await prisma.survey.findUnique({
    where: { clientId_wave: { clientId: client.id, wave } },
  });
  if (survey?.completedAt || survey?.closedAt) return null;
  if (survey?.snoozedUntil && survey.snoozedUntil > now) return null;
  if (!survey?.shownAt) {
    await prisma.survey.upsert({
      where: { clientId_wave: { clientId: client.id, wave } },
      create: { clientId: client.id, wave, shownAt: now },
      update: { shownAt: now },
    });
    await track(prisma, null, 'survey_shown', { wave });
  }
  return { wave };
}

export function registerSurveyRoutes(
  app: FastifyInstance,
  deps: { prisma: PrismaClient; notesKey: Buffer },
) {
  const { prisma } = deps;

  async function openSurvey(client: Client, wave: SurveyWave) {
    const survey = await prisma.survey.findUnique({
      where: { clientId_wave: { clientId: client.id, wave } },
    });
    // Отвечать можно только на показанную волну
    if (!survey?.shownAt) throw new HttpError(404, 'survey_not_found');
    return survey;
  }

  app.post('/api/client/survey/snooze', async (request) => {
    const client = await currentClient(prisma, request);
    const { wave } = surveyWaveBody.parse(request.body);
    const survey = await openSurvey(client, wave);
    const now = new Date();
    const second = survey.snoozeCount >= 1;
    await prisma.survey.update({
      where: { id: survey.id },
      data: second
        ? { snoozeCount: { increment: 1 }, closedAt: now }
        : {
            snoozeCount: { increment: 1 },
            snoozedUntil: new Date(now.getTime() + SURVEY_SNOOZE_MS),
          },
    });
    return { closed: second };
  });

  app.post('/api/client/survey', async (request): Promise<SurveyAnswerResponse> => {
    const client = await currentClient(prisma, request);
    const body = surveyAnswerBody.parse(request.body);
    const survey = await openSurvey(client, body.wave);
    if (survey.completedAt) throw new HttpError(409, 'survey_done');
    const change = body.change?.trim() || null;
    await prisma.survey.update({
      where: { id: survey.id },
      data: {
        completedAt: new Date(),
        guilt: body.guilt,
        ease: body.ease,
        changeEnc: change ? encryptNote(change, deps.notesKey) : null,
      },
    });
    // События без Telegram ID: метрика вины считается по доле, а не по людям
    await track(prisma, null, 'survey_completed', { wave: body.wave });
    if (body.guilt === 'OFTEN') await track(prisma, null, 'guilt_often', { wave: body.wave });
    return { guiltOften: body.guilt === 'OFTEN', askQuote: Boolean(change) };
  });

  app.post('/api/client/survey/quote', async (request) => {
    const client = await currentClient(prisma, request);
    const body = surveyQuoteBody.parse(request.body);
    const survey = await openSurvey(client, body.wave);
    if (!survey.completedAt) throw new HttpError(409, 'survey_not_done');
    await prisma.survey.update({
      where: { id: survey.id },
      data: { quoteConsent: body.consent, quoteAt: new Date() },
    });
    if (body.consent) await track(prisma, null, 'quote_consent_given', { wave: body.wave });
    return { ok: true };
  });

  // Отзыв согласия в настройках — по всем волнам сразу
  app.delete('/api/client/survey/quote', async (request) => {
    const client = await currentClient(prisma, request);
    await prisma.survey.updateMany({
      where: { clientId: client.id, quoteConsent: true },
      data: { quoteConsent: false, quoteAt: new Date() },
    });
    return { ok: true };
  });
}
