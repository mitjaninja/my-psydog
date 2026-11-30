import { Bot, InlineKeyboard, Keyboard, type Context } from 'grammy';
import { OPEN_APP_LABEL } from '../notifier.js';
import {
  CRISIS_LABEL,
  handleCallback,
  handleCrisis,
  handleStart,
  type BotReply,
  type FunnelDeps,
} from './funnel.js';

const INVITE_RE = /^inv_[A-Za-z0-9_-]{10}$/;

/** Ответ на /start [payload]: приветствие и кнопка web_app (с приглашением, если оно есть). */
export function startReply(payload: string, webAppUrl: string) {
  const invite = INVITE_RE.test(payload) ? payload : null;
  const url = invite ? `${webAppUrl}?startapp=${invite}` : webAppUrl;
  const text = invite
    ? 'Привет! Тебя пригласили познакомиться с Пушком - небольшим другом для практик между встречами с психологом. Нажми кнопку ниже.'
    : 'Привет! Здесь живёт Пушок - малыш, о котором можно заботиться между встречами с психологом. Нажми кнопку ниже, чтобы открыть его.';
  return { text, keyboard: new InlineKeyboard().webApp(OPEN_APP_LABEL, url) };
}

// Постоянная кнопка под полем ввода — во всех ветках бота
const crisisKeyboard = new Keyboard().text(CRISIS_LABEL).resized().persistent();

function toMarkup(r: BotReply) {
  if (r.buttons) {
    return InlineKeyboard.from(
      r.buttons.map((row) =>
        row.map((b) =>
          'url' in b ? InlineKeyboard.url(b.text, b.url) : InlineKeyboard.text(b.text, b.data),
        ),
      ),
    );
  }
  return r.crisisKeyboard ? crisisKeyboard : undefined;
}

async function send(ctx: Context, replies: BotReply[]) {
  for (const r of replies) {
    const markup = toMarkup(r);
    await ctx.reply(r.text, markup ? { reply_markup: markup } : {});
  }
}

export function createBot(token: string, webAppUrl: string, deps: Omit<FunnelDeps, 'botUsername'>) {
  const bot = new Bot(token);
  const funnel = (ctx: Context): FunnelDeps => ({ ...deps, botUsername: ctx.me.username });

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

  bot.hears(CRISIS_LABEL, async (ctx) => {
    if (!ctx.from) return;
    await send(ctx, await handleCrisis(funnel(ctx), BigInt(ctx.from.id)));
  });

  bot.on('callback_query:data', async (ctx) => {
    const data = ctx.callbackQuery.data;
    // Показать выбор и убрать кнопки, чтобы ответ не отправили дважды
    const pressed = ctx.callbackQuery.message?.reply_markup?.inline_keyboard
      .flat()
      .find((b) => 'callback_data' in b && b.callback_data === data);
    await ctx.answerCallbackQuery(pressed ? { text: pressed.text } : {});
    if (data !== 'br:change') await ctx.editMessageReplyMarkup().catch(() => undefined);
    await send(ctx, await handleCallback(funnel(ctx), BigInt(ctx.from.id), data));
  });

  bot.catch((err) => console.error('bot error', err.error));
  return bot;
}

/** Профиль бота. Лимиты Telegram: имя ≤ 64, описание ≤ 512, короткое описание ≤ 120. */
export const BOT_PROFILE = {
  name: 'Пушок - забота о себе',
  // «Что умеет этот бот?» — видно в пустом чате до нажатия «Старт»
  description:
    'Привет! Я Пушок - маленький друг, о котором можно заботиться между встречами с психологом.\n\n' +
    'Раз в день я спрошу, как ты, и предложу небольшую практику на 2-10 минут. ' +
    'Пропускать можно - я всегда рад тебя видеть.\n\n' +
    'Пушок живёт вместе с психологом. Если психолога пока нет - нажми «Старт», я подскажу, что можно сделать. ' +
    'Пушок не заменяет терапию и экстренную помощь.',
  // В профиле бота и при пересылке ссылки на него
  shortDescription:
    'Короткие практики заботы о себе между встречами с психологом. Бережно и без чувства вины.',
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
