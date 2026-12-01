// BotReply → разметка Telegram. Общая для бота и для отправки из API (финал подарочной практики).
import { fileURLToPath } from 'node:url';
import { InlineKeyboard, InputFile, type Api } from 'grammy';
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

export type BotImage = 'hello' | 'gift';

// Шаг 44: картинки загружаем файлом (multipart через тот же маршрут, что и все запросы к Telegram).
// По ссылке на наш сервер Telegram их скачать не может: из России сервер и Telegram друг друга не видят.
const IMAGES_DIR = fileURLToPath(new URL('../../assets/bot/', import.meta.url));
// После первой загрузки Telegram отдаёт file_id — дальше шлём его, файл повторно не грузим
const fileIds = new Map<BotImage, string>();

/** Отправить один ответ: с картинкой (подпись — текст) или обычным сообщением. */
export async function sendReply(api: Api, chatId: number, r: BotReply, log = console.error) {
  const markup = toMarkup(r);
  const extra = markup ? { reply_markup: markup } : {};
  if (r.photo) {
    try {
      const msg = await api.sendPhoto(
        chatId,
        fileIds.get(r.photo) ?? new InputFile(`${IMAGES_DIR}${r.photo}.jpg`),
        { caption: r.text, ...extra },
      );
      const id = msg.photo?.at(-1)?.file_id;
      if (id) fileIds.set(r.photo, id);
      return;
    } catch (e) {
      // Картинка не ушла — человек всё равно получает текст и кнопки
      fileIds.delete(r.photo);
      log('bot photo failed, sending text', e);
    }
  }
  await api.sendMessage(chatId, r.text, extra);
}
