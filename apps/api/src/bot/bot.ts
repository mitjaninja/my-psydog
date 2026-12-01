import { Bot, InlineKeyboard, type Context } from 'grammy';
import { OPEN_APP_LABEL } from '../notifier.js';
import {
  CRISIS_RE,
  handleCallback,
  handleCrisis,
  handleStart,
  handleStop,
  type BotReply,
  type FunnelDeps,
} from './funnel.js';
import { toMarkup } from './markup.js';
import { sendPaced } from './pace.js';
import { telegramClientOptions, type TelegramRoute } from './telegramClient.js';
import { handleIncomingText, handleWeeklyCallback } from '../weekly.js';

const INVITE_RE = /^inv_[A-Za-z0-9_-]{10}$/;

/** Ответ на /start [payload]: приветствие и кнопка web_app (с приглашением, если оно есть). */
export function startReply(payload: string, webAppUrl: string) {
  const invite = INVITE_RE.test(payload) ? payload : null;
  const url = invite ? `${webAppUrl}?startapp=${invite}` : webAppUrl;
  const text = invite
    ? 'Привет! Тебя пригласили познакомиться с Пушком - небольшим другом для практик между встречами с психологом. Нажми кнопку ниже.'
    : 'Привет! Здесь живёт Пушок - о нём можно заботиться между встречами с психологом. Нажми кнопку ниже, чтобы открыть его.';
  return { text, keyboard: new InlineKeyboard().webApp(OPEN_APP_LABEL, url) };
}

/** Ответы бота — постепенно (шаг 38): первое сразу, следующие после «печатает…». */
async function send(ctx: Context, replies: BotReply[]) {
  const chatId = ctx.chat?.id;
  if (chatId === undefined || !replies.length) return;
  const { first } = sendPaced(String(chatId), replies, {
    send: async (r) => {
      const markup = toMarkup(r);
      await ctx.api.sendMessage(chatId, r.text, markup ? { reply_markup: markup } : {});
    },
    typing: async () => {
      await ctx.api.sendChatAction(chatId, 'typing');
    },
    textOf: (r) => r.text,
    onError: (e) => console.error('bot paced send failed', e),
  });
  await first;
}

export function createBot(
  token: string,
  webAppUrl: string,
  deps: Omit<FunnelDeps, 'botUsername' | 'webAppUrl'>,
  telegram: TelegramRoute = {},
) {
  const bot = new Bot(token, { client: telegramClientOptions(telegram) });
  const funnel = (ctx: Context): FunnelDeps => ({
    ...deps,
    botUsername: ctx.me.username,
    webAppUrl,
  });

  bot.command('start', async (ctx) => {
    const payload = ctx.match.trim();
    // Приглашение от психолога — сразу в приложение, как раньше
    if (INVITE_RE.test(payload) || !ctx.from) {
      const { text, keyboard } = startReply(payload, webAppUrl);
      await ctx.reply(text, { reply_markup: keyboard });
      return;
    }
    await send(ctx, await handleStart(funnel(ctx), BigInt(ctx.from.id), payload));
  });

  bot.command('stop', async (ctx) => {
    if (!ctx.from) return;
    await send(ctx, await handleStop(funnel(ctx), BigInt(ctx.from.id)));
  });

  // Кнопки под полем ввода больше нет (шаг 29) — узнаём фразу, как бы человек её ни написал
  bot.hears(CRISIS_RE, async (ctx) => {
    if (!ctx.from) return;
    await send(ctx, await handleCrisis(funnel(ctx), BigInt(ctx.from.id)));
  });

  // «Не пиши», а потом человек сам написал — снова раз в неделю (Ф8)
  bot.on('message:text', async (ctx) => {
    if (!ctx.from || ctx.message.text.startsWith('/')) return;
    await send(ctx, await handleIncomingText(deps.prisma, BigInt(ctx.from.id)));
  });

  bot.on('callback_query:data', async (ctx) => {
    const data = ctx.callbackQuery.data;
    // Показать выбор и убрать кнопки, чтобы ответ не отправили дважды
    const pressed = ctx.callbackQuery.message?.reply_markup?.inline_keyboard
      .flat()
      .find((b) => 'callback_data' in b && b.callback_data === data);
    await ctx.answerCallbackQuery(pressed ? { text: pressed.text } : {});
    // Убираем кнопки только у вопросов с одним ответом (ветка, анкета). Под карточкой недели
    // «Попробовать» и частота остаются.
    if (/^(br:(HAS_PSY|NO_PSY|PSYCHOLOGIST)|pf:)/.test(data)) {
      await ctx.editMessageReplyMarkup().catch(() => undefined);
    }
    const tgId = BigInt(ctx.from.id);
    const weekly = data.startsWith('wk:')
      ? await handleWeeklyCallback(deps.prisma, tgId, data)
      : null;
    await send(ctx, weekly ?? (await handleCallback(funnel(ctx), tgId, data)));
  });

  bot.catch((err) => console.error('bot error', err.error));
  return bot;
}

/** Профиль бота. Лимиты Telegram: имя ≤ 64, описание ≤ 512, короткое описание ≤ 120. */
export const BOT_PROFILE = {
  name: 'Пушок - забота о себе',
  // «Что умеет этот бот?» — видно в пустом чате до нажатия «Старт»
  description:
    'Привет! Я Пушок - маленький друг, о котором можно заботиться.\n\n' +
    'Раз в день я спрошу, как ты, и предложу небольшую практику на 2-10 минут: подышать, побыть в безопасном месте, порадовать себя. ' +
    'Пропускать можно - я не обижаюсь и всегда рад тебя видеть.\n\n' +
    'Со мной можно и вместе с психологом, и без него. Если психолог есть, он увидит бережную сводку - только то, чем ты решишь поделиться.\n\n' +
    'Нажми «Старт» - для тебя есть практика в подарок.\n\n' +
    'Пушок не заменяет терапию и экстренную помощь.',
  // В профиле бота и при пересылке ссылки на него
  shortDescription:
    'Короткие практики заботы о себе - с психологом или без. Бережно и без чувства вины.',
};

/** Кнопка меню бота → Mini App; имя и описания — из BOT_PROFILE, если отличаются. */
export async function setupBotProfile(bot: Bot, webAppUrl: string) {
  await bot.api.setChatMenuButton({
    menu_button: { type: 'web_app', text: 'Пушок', web_app: { url: webAppUrl } },
  });
  const [name, description, short] = await Promise.all([
    bot.api.getMyName(),
    bot.api.getMyDescription(),
    bot.api.getMyShortDescription(),
  ]);
  if (name.name !== BOT_PROFILE.name) await bot.api.setMyName(BOT_PROFILE.name);
  if (description.description !== BOT_PROFILE.description) {
    await bot.api.setMyDescription(BOT_PROFILE.description);
  }
  if (short.short_description !== BOT_PROFILE.shortDescription) {
    await bot.api.setMyShortDescription(BOT_PROFILE.shortDescription);
  }
}

/** createBot, но ошибка настройки посредника не роняет процесс: лог и работа без бота. */
export function createBotSafely(
  token: string,
  webAppUrl: string,
  deps: Omit<FunnelDeps, 'botUsername' | 'webAppUrl'>,
  telegram: TelegramRoute,
  log: (msg: string) => void,
): Bot | null {
  try {
    return createBot(token, webAppUrl, deps, telegram);
  } catch (err) {
    log(`bot is OFF - check TELEGRAM_API_ROOT / TELEGRAM_PROXY in .env: ${(err as Error).message}`);
    return null;
  }
}
