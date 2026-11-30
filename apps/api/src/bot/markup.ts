// BotReply → разметка Telegram. Общая для бота и для отправки из API (финал подарочной практики).
import { InlineKeyboard, Keyboard } from 'grammy';
import { CRISIS_LABEL, type BotReply } from './funnel.js';

// Постоянная кнопка под полем ввода — во всех ветках бота
const crisisKeyboard = new Keyboard().text(CRISIS_LABEL).resized().persistent();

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
  return r.crisisKeyboard ? crisisKeyboard : undefined;
}
