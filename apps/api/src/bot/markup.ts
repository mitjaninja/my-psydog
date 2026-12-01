// BotReply → разметка Telegram. Общая для бота и для отправки из API (финал подарочной практики).
import { InlineKeyboard, type Api } from 'grammy';
import type { BotReply } from './funnel.js';

export function toMarkup(r: BotReply) {
  if (r.buttons) {
    return InlineKeyboard.from(
      r.buttons.map((row) =>
        row.map((b) =>
          'url' in b
            ? InlineKeyboard.url(b.text, b.url)
            : 'webApp' in b
              ? InlineKeyboard.webApp(b.text, b.webApp)
              : InlineKeyboard.text(b.text, b.data),
        ),
      ),
    );
  }
  return r.removeKeyboard ? { remove_keyboard: true as const } : undefined;
}

/** Отправить один ответ: с картинкой (подпись — текст) или обычным сообщением. */
export async function sendReply(api: Api, chatId: number, r: BotReply) {
  const markup = toMarkup(r);
  const extra = markup ? { reply_markup: markup } : {};
  if (r.photo) await api.sendPhoto(chatId, r.photo, { caption: r.text, ...extra });
  else await api.sendMessage(chatId, r.text, extra);
}

/** Шаг 43: картинка для первых сообщений бота — статика Mini App (`apps/web/public/bot`). Только https: Telegram скачивает её сам. */
export function botImage(webAppUrl: string, name: 'hello' | 'gift'): string | undefined {
  if (!webAppUrl.startsWith('https://')) return undefined;
  return new URL(`/bot/${name}.jpg`, webAppUrl).toString();
}
