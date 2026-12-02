// Общие типы и zod-схемы для web и api.
import { z } from 'zod';

export interface HealthResponse {
  ok: true;
}

export type Role = 'CLIENT' | 'PSYCHOLOGIST';

export interface MeResponse {
  id: string;
  tgId: string;
  firstName: string | null;
  role: Role | null;
  startParam: string | null;
  psychologist: { displayName: string } | null;
  client: { onboardedAt: string | null; hasPsychologist: boolean } | null;
}

// --- Роли и приглашения ---

export const registerPsychologistBody = z.object({
  displayName: z.string().trim().min(1).max(60),
});
export type RegisterPsychologistBody = z.infer<typeof registerPsychologistBody>;

export const createInviteBody = z.object({
  alias: z.string().trim().min(1).max(40),
});
export type CreateInviteBody = z.infer<typeof createInviteBody>;

export interface CreateInviteResponse {
  code: string;
  link: string;
}

export const acceptInviteResponse = z.object({ psychologistName: z.string() });
/** Клиент без психолога подключает психолога по приглашению (шаг 25): отдельное согласие. */
export const acceptInviteBody = z
  .object({ shareWithPsychologist: z.literal(true).optional() })
  .optional();
export type AcceptInviteResponse = z.infer<typeof acceptInviteResponse>;

export interface InvitePreview {
  psychologistName: string;
  status: 'active' | 'used' | 'expired';
}

export const INVITE_PREFIX = 'inv_';

// --- Потребности и состояния персонажа ---

export const NEED_IDS = ['SAFETY', 'AUTONOMY', 'EXPRESSION', 'PLAY', 'LIMITS'] as const;
export type Need = (typeof NEED_IDS)[number];

export const MOOD_IDS = ['CALM', 'JOYFUL', 'HIDING', 'SCARED'] as const;
export type Mood = (typeof MOOD_IDS)[number];

export const INPUT_TYPES = ['TEXT', 'LIST', 'CHECKLIST', 'TIMER'] as const;
export type InputType = (typeof INPUT_TYPES)[number];

/** Тексты потребностей для UI. TODO: проверка схема-терапевтом. */
export const NEEDS: Record<
  Need,
  {
    title: string;
    short: string;
    about: string;
    /** Шаг 52: описание на странице потребности — что это, как бывает, когда её мало, как о ней заботиться. */
    details: string[];
  }
> = {
  SAFETY: {
    title: 'Безопасность и привязанность',
    short: 'Безопасность',
    about: 'Пушку хочется, чтобы его обняли, утешили и были рядом.',
    details: [
      'Это потребность чувствовать, что ты не один(на): рядом есть кто-то надёжный, кто примет, утешит и не исчезнет.',
      'Когда её мало, бывает тревожно и одиноко. Хочется крепко держаться за людей - или, наоборот, ни к кому не приближаться, чтобы не было больно.',
      'Заботиться о ней - значит побыть в тепле: вспомнить место, где спокойно, сказать себе доброе слово, обнять себя или написать тому, с кем хорошо.',
    ],
  },
  AUTONOMY: {
    title: 'Автономия и компетентность',
    short: 'Самостоятельность',
    about: 'Пушку хочется что-то сделать самому и увидеть, что получается.',
    details: [
      'Это потребность чувствовать себя способным(ой): решать самому, пробовать новое и видеть, что у тебя получается.',
      'Когда её мало, появляется «я не справлюсь»: страшно начинать, хочется, чтобы кто-то решил за тебя, а свои успехи кажутся случайностью.',
      'Заботиться о ней - значит делать маленькие шаги: довести одно небольшое дело до конца, заметить, что уже умеешь, выбрать самому - даже в мелочи.',
    ],
  },
  EXPRESSION: {
    title: 'Выражение чувств и потребностей',
    short: 'Чувства',
    about: 'Пушку хочется рассказать, что он чувствует, и быть услышанным.',
    details: [
      'Это потребность замечать, что у тебя внутри, говорить об этом - и быть услышанным(ой).',
      'Когда её мало, чувства копятся. Сложно сказать «мне обидно» или «мне нужно», и кажется, что твои желания не так уж важны.',
      'Заботиться о ней - значит назвать, что ты сейчас чувствуешь, записать это или рассказать тому, кто умеет слушать. У любых чувств есть право быть.',
    ],
  },
  PLAY: {
    title: 'Спонтанность и игра',
    short: 'Игра',
    about: 'Пушку хочется поиграть и порадоваться просто так.',
    details: [
      'Это потребность радоваться просто так - без пользы, оценок и «надо».',
      'Когда её мало, жизнь становится серьёзной и тяжёлой: отдых кажется заслуженным только после всех дел, а радость - чем-то лишним.',
      'Заботиться о ней - значит разрешить себе немного лёгкости: поиграть, подурачиться, сделать что-то приятное без всякой цели.',
    ],
  },
  LIMITS: {
    title: 'Разумные границы',
    short: 'Границы',
    about: 'Пушок учится останавливаться и беречь себя.',
    details: [
      'Это потребность вовремя останавливаться и беречь себя: говорить «нет», не брать на себя всё и выдерживать, когда что-то идёт не так, как хочется.',
      'Когда её мало, легко перегрузиться и делать «ещё чуть-чуть» через силу - или, наоборот, бросать всё, как только становится скучно или трудно.',
      'Заботиться о ней - значит заметить, где пора остановиться, сказать «нет» одной вещи и дать себе отдых без чувства вины.',
    ],
  },
};

// --- Онбординг и согласия ---

export const CONSENT_VERSION = '1.0';
export const CONSENT_TYPES = [
  'data_processing',
  'share_with_psychologist',
  'crisis_notify',
] as const;
export type ConsentType = (typeof CONSENT_TYPES)[number];

/** Имя персонажа одно для всех, переименовать нельзя. */
export const CHARACTER_NAME = 'Пушок';

export const reminderHour = z.number().int().min(0).max(23).nullable();
export const timezone = z.string().refine((tz) => {
  try {
    new Intl.DateTimeFormat('en', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}, 'Unknown timezone');

export const onboardingBody = z.object({
  consents: z.object({
    // Обработка данных обязательна всегда; «психолог видит сводку» — обязательно, только если
    // психолог есть (шаг 25: без психолога это согласие не спрашиваем)
    dataProcessing: z.literal(true),
    shareWithPsychologist: z.boolean(),
    crisisNotify: z.boolean(),
  }),
  reminderHour,
  timezone: timezone.optional(),
});
export type OnboardingBody = z.infer<typeof onboardingBody>;

// --- Практики и ежедневная петля клиента ---

export type NeedScales = Record<Need, number>;

export interface PracticeDto {
  id: string;
  need: Need;
  title: string;
  summary: string;
  steps: string[];
  inputType: InputType;
  durationMin: number;
  isComforting: boolean;
}

export interface ClientHomeResponse {
  mood: Mood;
  checkedInToday: boolean;
  /** Была ли сегодня хоть одна практика — для приветствия, не для упрёка */
  practicedToday: boolean;
  /** Дата знакомства 'YYYY-MM-DD' (локальная) и сколько дней вместе, включая сегодня.
   *  Не сбрасывается от пропусков — это не стрик. */
  togetherSince: string;
  daysTogether: number;
  scales: NeedScales;
  assignments: { id: string; practice: PracticeDto }[];
  /** Карточка опроса пилота (Ф10): на 14-й и 28-й день, не в трудный день. */
  survey: { wave: 14 | 28 } | null;
}

export const checkinBody = z.object({
  mood: z.enum(MOOD_IDS),
  lowNeed: z.enum(NEED_IDS).nullable().optional(),
  isHardDay: z.boolean(),
});
export type CheckinBody = z.infer<typeof checkinBody>;

export interface CheckinResponse {
  suggestedPractice: PracticeDto | null;
}

export const NOTE_MAX_LENGTH = 4000;

export const completionBody = z.object({
  practiceId: z.string().min(1).max(64),
  note: z.string().trim().max(NOTE_MAX_LENGTH).optional(),
  shareNote: z.boolean(),
});
export type CompletionBody = z.infer<typeof completionBody>;

export interface CompletionResponse {
  id: string;
  need: Need;
  scaleBefore: number;
  scaleAfter: number;
  /** Шаг 8: в заметке нашлись тревожные слова → показать кризисный экран. */
  showCrisis: boolean;
}

export interface HistoryDay {
  date: string; // YYYY-MM-DD, локальная дата клиента
  items: {
    id: string;
    practiceId: string;
    title: string;
    need: Need;
    completedAt: string;
    note: string | null;
    shareNote: boolean;
  }[];
}

export const settingsBody = z
  .object({
    reminderHour: reminderHour.optional(),
    timezone: timezone.optional(),
  })
  .strict();
export type SettingsBody = z.infer<typeof settingsBody>;

export interface ClientSettings {
  reminderHour: number | null;
  timezone: string;
  /** Дано согласие на анонимную цитату из опроса (Ф10) — можно отозвать в настройках. */
  quoteConsent: boolean;
}

// --- Кабинет психолога ---

export interface PsyClientListItem {
  id: string;
  alias: string;
  lastActivityAt: string | null;
}

export const SUMMARY_PERIODS = [7, 14, 30] as const;
export type SummaryPeriod = (typeof SUMMARY_PERIODS)[number];

export interface PsyClientSummary {
  client: {
    id: string;
    alias: string;
    onboarded: boolean;
    timezone: string;
  };
  days: SummaryPeriod;
  /** Шкалы на сегодня (последние 7 дней) — как у клиента. */
  scales: NeedScales;
  /** Сколько практик каждой потребности за период. */
  completionsByNeed: NeedScales;
  checkins: number;
  hardDays: string[]; // YYYY-MM-DD
  completions: { id: string; title: string; need: Need; completedAt: string }[];
  /** Только заметки, которые клиент отметил «показать психологу». */
  sharedNotes: { completionId: string; title: string; completedAt: string; note: string }[];
  assignments: { id: string; practice: PracticeDto; activeFrom: string }[];
}

export const assignBody = z.object({
  practiceIds: z.array(z.string().min(1).max(64)).min(1).max(20),
});
export type AssignBody = z.infer<typeof assignBody>;
// --- Гостевая практика в подарок (шаг 16, Ф3) ---

/** startapp для кнопки «Открыть практику» в боте. */
export const GIFT_START = 'gift';
export const GIFT_LIMIT = 3;
export const GIFT_PRACTICE_ID = 'ten-min-joy';

export interface GuestState {
  practice: PracticeDto;
  /** Сколько подарков ещё осталось из GIFT_LIMIT. */
  giftsLeft: number;
  /** Можно ли сделать подарочную практику сейчас (остались и прошла неделя). */
  available: boolean;
  /** Когда откроется следующий подарок, если сейчас нельзя, но они остались. */
  nextAt: string | null;
}

export const GUEST_BRANCHES = ['HAS_PSY', 'NO_PSY', 'PSYCHOLOGIST'] as const;
export const guestBranchBody = z.object({ branch: z.enum(GUEST_BRANCHES) });
export type GuestBranchBody = z.infer<typeof guestBranchBody>;

// --- «Покажи психологу» (шаг 17, Ф4) ---

/** startapp/start у ссылки, которую клиент отправил психологу. Имени не раскрывает. */
export const CLIENT_REF_PREFIX = 'cl_';

export interface ShowPsyResponse {
  /** t.me/<бот>?start=cl_<код> — психолог открывает её в боте. */
  link: string;
  /** Текст по умолчанию; клиент может изменить его перед отправкой. */
  message: string;
}

/** Карточка «Клиент, который позвал вас» в кабинете психолога: только сам факт, без данных. */
export interface PsyReferral {
  code: string;
}

// --- «Психолога пока нет» (шаг 18, Ф5) ---

/** startapp кнопки «Что можно сделать» в ветке «Пока нет». */
export const NO_PSY_START = 'nopsy';

export interface NoPsyState {
  /** Когда человек встал в лист ожидания (ISO), иначе null. */
  waitlistAt: string | null;
}

/** События экранов Ф5, которые шлёт Mini App. */
export const NO_PSY_EVENTS = ['no_psy_screen', 'guide_opened'] as const;
export const noPsyEventBody = z.object({ name: z.enum(NO_PSY_EVENTS) });

// --- Опрос пилота (шаг 20, Ф10) ---

export const SURVEY_WAVES = [14, 28] as const;
export type SurveyWave = (typeof SURVEY_WAVES)[number];
export const GUILT_ANSWERS = ['NEVER', 'SOMETIMES', 'OFTEN'] as const;
export type GuiltAnswer = (typeof GUILT_ANSWERS)[number];

const waveSchema = z.union([z.literal(14), z.literal(28)]);
export const surveyWaveBody = z.object({ wave: waveSchema });
export const surveyAnswerBody = z.object({
  wave: waveSchema,
  guilt: z.enum(GUILT_ANSWERS),
  ease: z.number().int().min(1).max(5),
  change: z.string().trim().max(2000).optional(),
});
export type SurveyAnswerBody = z.infer<typeof surveyAnswerBody>;
export const surveyQuoteBody = z.object({ wave: waveSchema, consent: z.boolean() });
export type SurveyQuoteBody = z.infer<typeof surveyQuoteBody>;

export interface SurveyAnswerResponse {
  /** «Часто» про вину — экран «Спасибо, что сказал(а)». */
  guiltOften: boolean;
  /** Есть свободный ответ — есть что цитировать, показываем экран согласия. */
  askQuote: boolean;
}

// --- Карточка настроения для сторис (шаг 22, Ф9) ---
export const MOOD_CARD_EVENTS = ['mood_card_opened', 'mood_card_shared'] as const;
export const clientEventBody = z.object({ name: z.enum(MOOD_CARD_EVENTS) });

// --- Клиент без психолога (шаг 25) ---

/** startapp «Познакомиться с Пушком» — начать самому, без психолога. */
export const SOLO_START = 'solo';

// --- Кабинет психолога бесплатный, без пилота (шаг 24) ---

/** startapp кнопки «Открыть кабинет» из бота и рассылки дня запуска. */
export const PSY_START = 'psy';

export * from './crisis.js';
