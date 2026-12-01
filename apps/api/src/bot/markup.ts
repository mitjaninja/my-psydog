// BotReply → разметка Telegram. Общая для бота и для отправки из API (финал подарочной практики).
import { InlineKeyboard } from 'grammy';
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
