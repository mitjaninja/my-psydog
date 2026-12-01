// Шаг 15 (Ф2): маркетинговый отчёт команде раз в неделю. Только счётчики — без Telegram ID и имён.
import type { LeadBranch, PrismaClient } from '@prisma/client';
import { DAY_MS } from './lib/dates.js';

export interface MarketingReport {
  from: Date;
  to: Date;
  /** Сколько раз нажали «Старт» по каждой метке (без метки — «direct»). */
  startsBySource: Record<string, number>;
  /** Новые люди в боте по первой метке. */
  newLeadsBySource: Record<string, number>;
  /** Выбор ветки за период: доля «есть психолог», «пока нет», «я психолог». */
  branches: Record<LeadBranch, number>;
  psyForms: number;
  /** Опрос пилота (Ф10): ответивших и ответов «часто» про вину — метрика < 10%. */
  surveys: { completed: number; guiltOften: number };
  /** Встали в лист ожидания «без психолога» за период (Ф5). */
  waitlist: number;
  crisisFromBot: number;
  psychologists: { total: number; fromClients: number; fromColleagues: number };
  clientsJoined: number;
  /** Из них начали сами, без психолога (шаг 25). */
  soloClients: number;
}

function count(items: string[]) {
  const out: Record<string, number> = {};
  for (const k of items) out[k] = (out[k] ?? 0) + 1;
  return out;
}

export async function marketingReport(
  prisma: PrismaClient,
  to = new Date(),
  from = new Date(to.getTime() - 7 * DAY_MS),
): Promise<MarketingReport> {
  const period = { gte: from, lt: to };
  const [
    starts,
    leads,
    branchEvents,
    psyForms,
    crisis,
    psychologists,
    clientsJoined,
    waitlist,
    surveysDone,
    guiltOften,
  ] = await Promise.all([
    prisma.event.findMany({ where: { name: 'bot_start', createdAt: period } }),
    prisma.lead.findMany({ where: { createdAt: period }, select: { source: true } }),
    prisma.event.findMany({ where: { name: 'branch_selected', createdAt: period } }),
    prisma.event.count({ where: { name: 'psy_application_sent', createdAt: period } }),
    prisma.event.count({ where: { name: 'crisis_opened_from_bot', createdAt: period } }),
    prisma.psychologist.findMany({
      where: { createdAt: period },
      select: { user: { select: { tgId: true } } },
    }),
    prisma.client.count({ where: { createdAt: period } }),
    prisma.lead.count({ where: { waitlistAt: period } }),
    prisma.survey.count({ where: { completedAt: period } }),
    prisma.survey.count({ where: { completedAt: period, guilt: 'OFTEN' } }),
  ]);
  const soloClients = await prisma.client.count({
    where: { createdAt: period, psychologistId: null },
  });

  // Откуда пришли психологи — по первой метке их лида
  const psyLeads = await prisma.lead.findMany({
    where: { tgId: { in: psychologists.map((p) => p.user.tgId) } },
    select: { source: true },
  });

  const sourceOf = (props: unknown) =>
    (props as { source?: string | null } | null)?.source ?? 'direct';
  const branches: Record<LeadBranch, number> = { HAS_PSY: 0, NO_PSY: 0, PSYCHOLOGIST: 0 };
  for (const e of branchEvents) {
    const b = (e.props as { branch?: LeadBranch } | null)?.branch;
    if (b) branches[b] += 1;
  }

  return {
    from,
    to,
    startsBySource: count(starts.map((e) => sourceOf(e.props))),
    newLeadsBySource: count(leads.map((l) => l.source ?? 'direct')),
    branches,
    psyForms,
    waitlist,
    surveys: { completed: surveysDone, guiltOften },
    crisisFromBot: crisis,
    psychologists: {
      total: psychologists.length,
      fromClients: psyLeads.filter((l) => l.source?.startsWith('cl_')).length,
      fromColleagues: psyLeads.filter((l) => l.source?.startsWith('ref_')).length,
    },
    clientsJoined,
    soloClients,
  };
}

const pct = (n: number, total: number) => (total ? `${Math.round((n / total) * 100)}%` : '-');
const day = (d: Date) => d.toISOString().slice(0, 10);

export function formatReport(r: MarketingReport): string {
  const lines = (rec: Record<string, number>) =>
    Object.entries(rec)
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `  ${k}: ${v}`);
  const totalBranches = r.branches.HAS_PSY + r.branches.NO_PSY + r.branches.PSYCHOLOGIST;
  return [
    `Пушок: отчёт за ${day(r.from)} - ${day(r.to)}`,
    '',
    'Старты бота по меткам:',
    ...lines(r.startsBySource),
    'Новые люди по первой метке:',
    ...lines(r.newLeadsBySource),
    '',
    `Ветки (${totalBranches}):`,
    `  есть психолог: ${r.branches.HAS_PSY} (${pct(r.branches.HAS_PSY, totalBranches)})`,
    `  пока нет: ${r.branches.NO_PSY} (${pct(r.branches.NO_PSY, totalBranches)})`,
    `  я психолог: ${r.branches.PSYCHOLOGIST} (${pct(r.branches.PSYCHOLOGIST, totalBranches)})`,
    `Лист ожидания без психолога: ${r.waitlist}`,
    `Опрос пилота: ответили ${r.surveys.completed}, «часто» про вину ${r.surveys.guiltOften} (${pct(r.surveys.guiltOften, r.surveys.completed)}, цель < 10%)`,
    `Анкет психологов: ${r.psyForms}`,
    `«Мне очень плохо» из бота: ${r.crisisFromBot}`,
    '',
    `Кабинетов психологов создано: ${r.psychologists.total}`,
    `  от клиентов (cl_): ${r.psychologists.fromClients}`,
    `  от коллег (ref_): ${r.psychologists.fromColleagues}`,
    `Новых клиентов: ${r.clientsJoined}, из них без психолога: ${r.soloClients}`,
  ].join('\n');
}

/** Цитаты для блога: только с согласием «Да, анонимно», дословно, без имени и дат. */
export async function consentedQuotes(prisma: PrismaClient, decrypt: (enc: string) => string) {
  const rows = await prisma.survey.findMany({
    where: { quoteConsent: true, changeEnc: { not: null } },
    select: { changeEnc: true },
  });
  return rows.map((r) => decrypt(r.changeEnc!));
}
