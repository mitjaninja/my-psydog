// Шаг 15 (Ф1, Ф2): бот до приложения — приветствие, три дорожки, анкета психолога, метки источника.
// Логика отдельно от grammy: функции возвращают ответы-данные, их легко проверить в тестах.
import { randomBytes } from 'node:crypto';
import type { LeadBranch, Prisma, PrismaClient } from '@prisma/client';
import { CRISIS_CONTACTS, EMERGENCY, GIFT_START } from '@psydog/shared';
import { DAY_MS } from '../lib/dates.js';

export const CRISIS_LABEL = 'Мне очень плохо';
export const CHANGE_LABEL = 'Изменить ответ';

/** Кнопка ответа: callback (data), ссылка (url) или Mini App (webApp). */
export type BotButton =
  { text: string; data: string } | { text: string; url: string } | { text: string; webApp: string };

export interface BotReply {
  text: string;
  /** Ряды inline-кнопок под сообщением. */
  buttons?: BotButton[][];
  /** Постоянная кнопка «Мне очень плохо» под полем ввода. */
  crisisKeyboard?: boolean;
}

export interface FunnelDeps {
  prisma: PrismaClient;
  botUsername: string;
  webAppUrl: string;
}

// --- Метки источника (Ф2) ---

// ig_rNN — рилс, ig_cNN — карусель, ig_st — сторис, tg_ch — канал,
// cl_<код> — ссылка, которую клиент отправил психологу, ref_<имя> — психолог зовёт коллегу.
const SOURCE_RE = /^(ig_r\d{2}|ig_c\d{2}|ig_st|tg_ch|cl_[a-f0-9]{8}|ref_[A-Za-z0-9_]{1,32})$/;

export function parseSource(payload: string): string | null {
  return SOURCE_RE.test(payload) ? payload : null;
}

export function track(
  prisma: PrismaClient,
  tgId: bigint | null,
  name: string,
  props?: Prisma.InputJsonValue,
) {
  return prisma.event.create({ data: { tgId, name, props } });
}

// --- Тексты (тон Пушка: тепло, на «ты», без давления) ---

const BRANCH_TITLE: Record<LeadBranch, string> = {
  HAS_PSY: 'Есть',
  NO_PSY: 'Пока нет',
  PSYCHOLOGIST: 'Я психолог',
};

const QUESTION: BotReply = {
  text: 'Чтобы я понял, как помочь дальше: у тебя есть психолог?',
  buttons: [
    [
      { text: BRANCH_TITLE.HAS_PSY, data: 'br:HAS_PSY' },
      { text: BRANCH_TITLE.NO_PSY, data: 'br:NO_PSY' },
    ],
    [{ text: BRANCH_TITLE.PSYCHOLOGIST, data: 'br:PSYCHOLOGIST' }],
  ],
};

export const NUDGE_TEXT = 'Пушок всё ещё здесь. Можно ответить, когда будет удобно.';

export const PSY_MESSAGE =
  'Нашёл(ла) приложение Пушок для небольших практик между сессиями. ' +
  'Психолог видит бережную сводку, клиентам бесплатно. Посмотрите?';

// Анкета психолога: три вопроса кнопками. Значения — короткие коды для callback_data (≤ 64 байт).
export const PSY_FORM = [
  {
    field: 'psyMethod',
    question: 'В каком методе работаете?',
    options: [
      ['schema', 'Схема-терапия'],
      ['cbt', 'КПТ'],
      ['other', 'Другое'],
    ],
  },
  {
    field: 'psyClients',
    question: 'Сколько у вас сейчас клиентов?',
    options: [
      ['lt5', 'До 5'],
      ['5-15', '5-15'],
      ['gt15', 'Больше 15'],
    ],
  },
  {
    field: 'psyHomework',
    question: 'Как сейчас даёте домашние задания?',
    options: [
      ['oral', 'Устно'],
      ['chat', 'В мессенджере'],
      ['doc', 'В документе'],
      ['none', 'Не даю'],
    ],
  },
] as const;

function psyQuestion(i: number): BotReply {
  const q = PSY_FORM[i]!;
  const buttons = q.options.map(([value, text]) => ({ text, data: `pf:${i}:${value}` }));
  return {
    text: `${i + 1} из ${PSY_FORM.length}\n${q.question}`,
    // По два в ряд — как на канвасе
    buttons: buttons.length > 3 ? [buttons.slice(0, 2), buttons.slice(2)] : [buttons],
  };
}

export function crisisReply(): BotReply {
  const lines = [EMERGENCY, ...CRISIS_CONTACTS].map(
    (c) => `${c.title}: ${c.display}${c.note ? ` (${c.note.toLowerCase()})` : ''}`,
  );
  return {
    text:
      'Ты не один(на). Сейчас главное - чтобы рядом был живой человек. ' +
      'Позвони тому, кому доверяешь, или в службу помощи:\n\n' +
      lines.join('\n') +
      '\n\nПушок не заменяет терапию и экстренную помощь.',
    crisisKeyboard: true,
  };
}

function shareUrl(botUsername: string, refCode: string) {
  const link = `https://t.me/${botUsername}?start=cl_${refCode}`;
  return {
    link,
    // Стандартное «Поделиться» Телеграма: человек сам выбирает чат с психологом
    share: `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(PSY_MESSAGE)}`,
  };
}

function branchReplies(branch: LeadBranch, refCode: string, botUsername: string): BotReply[] {
  const change = [{ text: CHANGE_LABEL, data: 'br:change' }];
  if (branch === 'HAS_PSY') {
    const { link, share } = shareUrl(botUsername, refCode);
    return [
      {
        text:
          'Здорово! Я живу вместе с психологом: ты делаешь небольшие практики, а он видит бережную сводку.\n\n' +
          'Вот готовое сообщение - его можно переслать своему психологу.',
      },
      {
        text: `${PSY_MESSAGE}\n${link}`,
        buttons: [[{ text: 'Переслать психологу', url: share }], change],
      },
    ];
  }
  if (branch === 'NO_PSY') {
    return [
      {
        text:
          'Это нормально. Я работаю вместе со специалистом, чтобы рядом всегда был кто-то живой.\n\n' +
          'Записал тебя в лист ожидания - напишу, когда появятся новые психологи или режим без психолога.',
        buttons: [change],
      },
    ];
  }
  return [
    {
      text: 'Рад знакомству! Мы набираем психологов в пилот. Три коротких вопроса - и заявка готова.',
    },
    psyQuestion(0),
  ];
}

// --- Обработчики ---

export async function ensureLead(prisma: PrismaClient, tgId: bigint) {
  return prisma.lead.upsert({
    where: { tgId },
    create: { tgId, refCode: randomBytes(4).toString('hex') },
    update: {},
  });
}

/** /start без приглашения. Первая метка — источник навсегда, остальные копятся в истории. */
export async function handleStart(
  deps: FunnelDeps,
  tgId: bigint,
  payload: string,
): Promise<BotReply[]> {
  const { prisma } = deps;
  const source = parseSource(payload);
  const lead = await ensureLead(prisma, tgId);
  if (source) {
    await prisma.leadSource.create({ data: { tgId, label: source } });
    if (!lead.source) await prisma.lead.update({ where: { tgId }, data: { source } });
  }
  await track(prisma, tgId, 'bot_start', { source });

  const hello: BotReply = {
    text: 'Привет! Я Пушок. Спасибо, что заглянул(а).',
    crisisKeyboard: true,
  };
  // Ф3: одна маленькая практика прямо в Mini App, без регистрации
  const gift: BotReply = {
    text: 'Для тебя есть маленькая практика в подарок.',
    buttons: [[{ text: 'Открыть практику', webApp: `${deps.webAppUrl}?startapp=${GIFT_START}` }]],
  };
  // Повторный /start: ветку не сбрасываем
  if (lead.branch) {
    return [
      hello,
      {
        text: `Ты уже ответил(а): «${BRANCH_TITLE[lead.branch]}». Если что-то поменялось - можно ответить заново.`,
        buttons: [[{ text: CHANGE_LABEL, data: 'br:change' }]],
      },
    ];
  }
  return [hello, gift, QUESTION];
}

/** Выбор ветки — кнопкой в боте или на финале подарочной практики в Mini App. */
export async function selectBranch(
  deps: FunnelDeps,
  tgId: bigint,
  branch: LeadBranch,
): Promise<BotReply[]> {
  const { prisma } = deps;
  const lead = await ensureLead(prisma, tgId);
  await prisma.lead.update({ where: { tgId }, data: { branch, branchAt: new Date() } });
  await track(prisma, tgId, 'branch_selected', { branch });
  if (branch === 'HAS_PSY') await track(prisma, tgId, 'forward_to_psy_shown');
  return branchReplies(branch, lead.refCode, deps.botUsername);
}

/** Нажатие inline-кнопки. Неизвестные данные — пустой ответ. */
export async function handleCallback(
  deps: FunnelDeps,
  tgId: bigint,
  data: string,
): Promise<BotReply[]> {
  const { prisma } = deps;
  await ensureLead(prisma, tgId);

  if (data === 'br:change') return [QUESTION];

  const branchMatch = /^br:(HAS_PSY|NO_PSY|PSYCHOLOGIST)$/.exec(data);
  if (branchMatch) return selectBranch(deps, tgId, branchMatch[1] as LeadBranch);

  const formMatch = /^pf:(\d):([a-z0-9-]+)$/.exec(data);
  if (formMatch) {
    const i = Number(formMatch[1]);
    const q = PSY_FORM[i];
    const option = q?.options.find(([value]) => value === formMatch[2]);
    if (!q || !option) return [];
    const last = i === PSY_FORM.length - 1;
    await prisma.lead.update({
      where: { tgId },
      data: { [q.field]: option[1], ...(last ? { psyFormAt: new Date() } : {}) },
    });
    if (!last) return [psyQuestion(i + 1)];
    await track(prisma, tgId, 'psy_form_submitted');
    return [
      { text: 'Заявка принята! Мы выберем психологов в пилот и ответим здесь, в этом чате.' },
    ];
  }

  return [];
}

export async function handleCrisis(deps: FunnelDeps, tgId: bigint): Promise<BotReply[]> {
  await track(deps.prisma, tgId, 'crisis_opened_from_bot');
  return [crisisReply()];
}

/**
 * Раз в час: одно «Пушок всё ещё здесь» тем, кто сутки назад написал боту и не выбрал ветку.
 * Больше не пишем. Тех, кто уже пришёл в приложение по приглашению, не трогаем.
 */
export async function runLeadNudges(
  deps: { prisma: PrismaClient; send: (tgId: bigint, text: string) => Promise<boolean> },
  now = new Date(),
) {
  const { prisma } = deps;
  const leads = await prisma.lead.findMany({
    where: { branch: null, nudgedAt: null, createdAt: { lte: new Date(now.getTime() - DAY_MS) } },
  });
  const users = await prisma.user.findMany({
    // Гость в Mini App (Ф3) — ещё не «в приложении»: роль появляется с приглашением или кабинетом
    where: { tgId: { in: leads.map((l) => l.tgId) }, role: { not: null } },
    select: { tgId: true },
  });
  const inApp = new Set(users.map((u) => u.tgId));
  const nudged: bigint[] = [];
  for (const lead of leads) {
    if (inApp.has(lead.tgId)) continue;
    // Отмечаем до отправки: даже если Телеграм не доставил, второй раз не пишем
    await prisma.lead.update({ where: { tgId: lead.tgId }, data: { nudgedAt: now } });
    await deps.send(lead.tgId, NUDGE_TEXT);
    nudged.push(lead.tgId);
  }
  return nudged;
}
