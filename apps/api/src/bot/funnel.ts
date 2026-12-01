// Шаг 15 (Ф1, Ф2): бот до приложения — приветствие, три дорожки, анкета психолога, метки источника.
// Логика отдельно от grammy: функции возвращают ответы-данные, их легко проверить в тестах.
import { randomBytes } from 'node:crypto';
import type { LeadBranch, Prisma, PrismaClient } from '@prisma/client';
import {
  CRISIS_CONTACTS,
  EMERGENCY,
  GIFT_START,
  NO_PSY_START,
  PSY_START,
  SOLO_START,
} from '@psydog/shared';
import { DAY_MS } from '../lib/dates.js';
import { botImage } from './markup.js';

export const CRISIS_LABEL = 'Мне очень плохо';
/** «Мне очень плохо» в любом регистре, со знаками вокруг: «мне очень плохо!», «Мне очень плохо...» */
export const CRISIS_RE = /мне\s+очень\s+плохо/i;
export const CHANGE_LABEL = 'Изменить ответ';

/** Кнопка ответа: callback (data), ссылка (url) или Mini App (webApp). */
export type BotButton =
  { text: string; data: string } | { text: string; url: string } | { text: string; webApp: string };

export interface BotReply {
  text: string;
  /** Ряды inline-кнопок под сообщением. */
  buttons?: BotButton[][];
  /**
   * Убрать клавиатуру под полем ввода. Раньше там была постоянная кнопка «Мне очень плохо»;
   * по решению владельца её нет (шаг 29) — у тех, кто её уже видел, бот её убирает.
   * Слова «Мне очень плохо», написанные боту, по-прежнему дают телефоны помощи.
   */
  removeKeyboard?: boolean;
  /** Картинка над текстом (https-ссылка); текст становится подписью. */
  photo?: string;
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
    removeKeyboard: true,
  };
}

export function shareUrl(botUsername: string, refCode: string, text = PSY_MESSAGE) {
  const link = `https://t.me/${botUsername}?start=cl_${refCode}`;
  return {
    link,
    // Стандартное «Поделиться» Телеграма: человек сам выбирает чат с психологом
    share: `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`,
  };
}

function branchReplies(branch: LeadBranch, refCode: string, deps: FunnelDeps): BotReply[] {
  const { botUsername } = deps;
  const change = [{ text: CHANGE_LABEL, data: 'br:change' }];
  if (branch === 'HAS_PSY') {
    const { link, share } = shareUrl(botUsername, refCode);
    return [
      {
        text:
          'Здорово! С психологом ещё лучше: ты делаешь небольшие практики, а он видит бережную сводку.\n\n' +
          'Вот готовое сообщение - его можно переслать своему психологу.',
      },
      {
        text: `${PSY_MESSAGE}\n${link}`,
        buttons: [[{ text: 'Переслать психологу', url: share }], change],
      },
      // Шаг 25: не ждать психолога — он подключится, когда откроет ссылку
      {
        text: 'А начать можно уже сейчас - психолог подключится, когда откроет ссылку.',
        buttons: [
          [{ text: 'Познакомиться с Пушком', webApp: `${deps.webAppUrl}?startapp=${SOLO_START}` }],
        ],
      },
    ];
  }
  if (branch === 'NO_PSY') {
    return [
      {
        // Шаг 25: Пушок может жить у человека и без психолога; психолога можно подключить позже
        text:
          'Это нормально. Я могу жить у тебя и без психолога: короткие практики на пару минут, ' +
          'без оценок и упрёков. А если психолог появится - его можно будет подключить.\n\n' +
          'Пушок не заменяет терапию и экстренную помощь.',
        buttons: [
          [{ text: 'Познакомиться с Пушком', webApp: `${deps.webAppUrl}?startapp=${SOLO_START}` }],
          [{ text: 'Как выбрать психолога', webApp: `${deps.webAppUrl}?startapp=${NO_PSY_START}` }],
          change,
        ],
      },
    ];
  }
  return [
    // Шаг 24: пилота нет — кабинет бесплатный и открывается сразу; анкета необязательная
    {
      text: 'Рад знакомству! Кабинет психолога бесплатный - открыть его можно прямо сейчас.',
      buttons: [[{ text: 'Открыть кабинет', webApp: `${deps.webAppUrl}?startapp=${PSY_START}` }]],
    },
    {
      text: `Если есть минутка - три коротких вопроса, чтобы мы делали Пушка удобнее.\n\n${psyQuestion(0).text}`,
      buttons: psyQuestion(0).buttons,
    },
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
  // Вернулся после /stop — снова можно писать
  if (lead.unsubscribedAt) {
    await prisma.lead.update({ where: { tgId }, data: { unsubscribedAt: null } });
  }
  if (source) {
    await prisma.leadSource.create({ data: { tgId, label: source } });
    if (!lead.source) await prisma.lead.update({ where: { tgId }, data: { source } });
  }
  await track(prisma, tgId, 'bot_start', { source });

  // Ф4: психолог открыл ссылку, которую ему переслал клиент
  if (source?.startsWith('cl_')) {
    const client = await prisma.lead.findUnique({ where: { refCode: source.slice(3) } });
    if (client && client.tgId !== tgId) {
      await track(prisma, tgId, 'client_ref_opened');
      if (!client.refOpenedAt) {
        await prisma.lead.update({
          where: { tgId: client.tgId },
          data: { refOpenedAt: new Date() },
        });
      }
      return [psyLanding(deps.webAppUrl, source)];
    }
  }

  const hello: BotReply = {
    text: 'Привет! Я Пушок. Спасибо, что заглянул(а).',
    removeKeyboard: true,
    photo: botImage(deps.webAppUrl, 'hello'),
  };
  // Ф3: одна маленькая практика прямо в Mini App, без регистрации
  const gift: BotReply = {
    text: 'Для тебя есть маленькая практика в подарок.',
    photo: botImage(deps.webAppUrl, 'gift'),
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

/** Лендинг для психолога в боте: дальше — Mini App с тем же cl_ (лендинг, кабинет, карточка). */
function psyLanding(webAppUrl: string, source: string): BotReply {
  return {
    text:
      'Здравствуйте! Ваш клиент хочет делать практики с Пушком - небольшие упражнения между сессиями.\n\n' +
      'Вы видите бережную сводку: настроение, потребности и практики клиента за неделю, ' +
      'и назначаете практики в пару касаний. Имя клиента мы не показываем - вы узнаете его из сообщения, которое он написал сам.',
    buttons: [[{ text: 'Открыть Пушка', webApp: `${webAppUrl}?startapp=${source}` }]],
  };
}

/** Ветка «Есть»: впервые показали ссылку для психолога — отсчёт 7 дней до одного «Напомнить?». */
async function markRefSent(prisma: PrismaClient, tgId: bigint, refSentAt: Date | null) {
  if (refSentAt) return;
  await prisma.lead.update({ where: { tgId }, data: { refSentAt: new Date() } });
  await track(prisma, tgId, 'client_ref_created');
}

/** Ф5: лист ожидания — «Пока нет» в боте или «Встать в лист ожидания» в Mini App. Один раз. */
async function joinWaitlist(prisma: PrismaClient, tgId: bigint, waitlistAt: Date | null) {
  if (waitlistAt) return;
  await prisma.lead.update({ where: { tgId }, data: { waitlistAt: new Date() } });
  await track(prisma, tgId, 'waitlist_joined_no_psy');
}

/** Ф5 из Mini App: ветка «Пока нет» и лист ожидания, без сообщений в чат. */
export async function joinWaitlistFromApp(prisma: PrismaClient, tgId: bigint) {
  const lead = await ensureLead(prisma, tgId);
  if (lead.branch !== 'NO_PSY') {
    await prisma.lead.update({ where: { tgId }, data: { branch: 'NO_PSY', branchAt: new Date() } });
    await track(prisma, tgId, 'branch_selected', { branch: 'NO_PSY' });
  }
  await joinWaitlist(prisma, tgId, lead.waitlistAt);
}

/** Ветка без ответа бота: клиент сам отправил ссылку психологу из Mini App (Ф4). */
export async function markSentToPsy(prisma: PrismaClient, tgId: bigint) {
  const lead = await ensureLead(prisma, tgId);
  await prisma.lead.update({
    where: { tgId },
    data: { branch: 'HAS_PSY', branchAt: lead.branch === 'HAS_PSY' ? undefined : new Date() },
  });
  if (lead.branch !== 'HAS_PSY')
    await track(prisma, tgId, 'branch_selected', { branch: 'HAS_PSY' });
  await markRefSent(prisma, tgId, lead.refSentAt);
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
  if (branch === 'HAS_PSY') {
    await track(prisma, tgId, 'forward_to_psy_shown');
    await markRefSent(prisma, tgId, lead.refSentAt);
  }
  if (branch === 'NO_PSY') await joinWaitlist(prisma, tgId, lead.waitlistAt);
  if (branch === 'PSYCHOLOGIST') await track(prisma, tgId, 'psy_application_started');
  return branchReplies(branch, lead.refCode, deps);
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
  if (data === 'ref:no') {
    await track(prisma, tgId, 'ref_nudge_declined');
    return [{ text: 'Хорошо, не будем. Пушок рядом.' }];
  }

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
    await track(prisma, tgId, 'psy_application_sent');
    return [{ text: 'Спасибо! Это поможет сделать Пушка удобнее для вас и ваших клиентов.' }];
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
    where: {
      branch: null,
      nudgedAt: null,
      unsubscribedAt: null,
      weeklyFreq: { not: 'OFF' },
      createdAt: { lte: new Date(now.getTime() - DAY_MS) },
    },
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

// Ф4: напоминание психологу — новый текст, без давления
export const PSY_REMINDER_MESSAGE =
  'Напоминаю про Пушка - приложение для небольших практик между сессиями. ' +
  'Если будет минутка, посмотрите - мне было бы полезно.';
export const REF_NUDGE_TEXT =
  'Психолог пока не открыл ссылку. Так бывает - у психологов много дел, и он не обязан. ' +
  'Напомнить ему с новым текстом?';
export const REF_NUDGE_AFTER_MS = 7 * DAY_MS;

/**
 * Раз в час: клиенту, чей психолог неделю не открывал ссылку cl_, — одно предложение напомнить.
 * Не открыл и после — больше не пишем. Уже клиент в приложении — не пишем.
 */
export async function runRefNudges(
  deps: {
    prisma: PrismaClient;
    botUsername: string;
    reply: (tgId: bigint, replies: BotReply[]) => Promise<boolean>;
  },
  now = new Date(),
) {
  const { prisma } = deps;
  const leads = await prisma.lead.findMany({
    where: {
      branch: 'HAS_PSY',
      refOpenedAt: null,
      refNudgedAt: null,
      unsubscribedAt: null,
      weeklyFreq: { not: 'OFF' },
      refSentAt: { lte: new Date(now.getTime() - REF_NUDGE_AFTER_MS) },
    },
  });
  const inApp = new Set(
    (
      await prisma.user.findMany({
        where: { tgId: { in: leads.map((l) => l.tgId) }, role: { not: null } },
        select: { tgId: true },
      })
    ).map((u) => u.tgId),
  );
  const nudged: bigint[] = [];
  for (const lead of leads) {
    if (inApp.has(lead.tgId)) continue;
    await prisma.lead.update({ where: { tgId: lead.tgId }, data: { refNudgedAt: now } });
    const { share } = shareUrl(deps.botUsername, lead.refCode, PSY_REMINDER_MESSAGE);
    await deps.reply(lead.tgId, [
      {
        text: REF_NUDGE_TEXT,
        buttons: [
          [
            { text: 'Напомнить психологу', url: share },
            { text: 'Не надо', data: 'ref:no' },
          ],
        ],
      },
    ]);
    nudged.push(lead.tgId);
  }
  return nudged;
}

/** /stop: больше ничего не присылаем — ни напоминаний, ни рассылки запуска. /start возвращает. */
export async function handleStop(deps: FunnelDeps, tgId: bigint): Promise<BotReply[]> {
  await ensureLead(deps.prisma, tgId);
  await deps.prisma.lead.update({ where: { tgId }, data: { unsubscribedAt: new Date() } });
  await track(deps.prisma, tgId, 'unsubscribed');
  return [
    {
      text: 'Хорошо, больше не буду писать первым. Если захочешь вернуться - просто нажми /start. Пушок будет рад.',
    },
  ];
}
