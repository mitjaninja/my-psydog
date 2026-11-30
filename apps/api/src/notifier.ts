import { Api, InlineKeyboard } from 'grammy';
import type { BotReply } from './bot/funnel.js';
import { toMarkup } from './bot/markup.js';

export interface SendOptions {
  /** Добавить кнопку, открывающую Mini App. */
  webAppUrl?: string;
}

/** Отправка сообщений пользователям в Telegram. В тестах — фейк. */
export interface Notifier {
  send(tgId: bigint, text: string, opts?: SendOptions): Promise<boolean>;
  /** Сообщения воронки бота с кнопками (Ф3: путь, выбранный в Mini App, продолжается в чате). */
  reply(tgId: bigint, replies: BotReply[]): Promise<boolean>;
}

export const OPEN_APP_LABEL = 'К Пушку';

export function telegramNotifier(api: Api, log: (e: unknown) => void): Notifier {
  return {
    async send(tgId, text, opts) {
      try {
        await api.sendMessage(Number(tgId), text, {
          ...(opts?.webAppUrl
            ? { reply_markup: new InlineKeyboard().webApp(OPEN_APP_LABEL, opts.webAppUrl) }
            : {}),
        });
        return true;
      } catch (err) {
        // Например, психолог ни разу не открыл чат с ботом — Telegram не даст написать первым
        log(err);
        return false;
      }
    },
    async reply(tgId, replies) {
      try {
        for (const r of replies) {
          const markup = toMarkup(r);
          await api.sendMessage(Number(tgId), r.text, markup ? { reply_markup: markup } : {});
        }
        return true;
      } catch (err) {
        log(err);
        return false;
      }
    },
  };
}

/** Без BOT_TOKEN (dev): пишет в лог вместо Telegram. */
export function logNotifier(log: (msg: string) => void): Notifier {
  return {
    async send(tgId, text) {
      log(`[notify ${tgId}] ${text}`);
      return true;
    },
    async reply(tgId, replies) {
      for (const r of replies) log(`[bot ${tgId}] ${r.text}`);
      return true;
    },
  };
}
