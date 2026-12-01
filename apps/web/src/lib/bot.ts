// Username бота: при сборке на сервере — из BOT_USERNAME в .env (Dockerfile → VITE_BOT_USERNAME).
export const BOT_USERNAME = import.meta.env.VITE_BOT_USERNAME || 'pushok_care_bot';

// Метка из ссылки (inv_…, gift, cl_…) — переносим в Telegram, только безопасные символы
const START_PARAM_RE = /^[A-Za-z0-9_-]{1,64}$/;

/** Ссылка, открывающая Mini App бота в Telegram, с той же меткой, если она была. */
export function telegramAppLink(startParam: string | null): string {
  const base = `https://t.me/${BOT_USERNAME}/app`;
  return startParam && START_PARAM_RE.test(startParam) ? `${base}?startapp=${startParam}` : base;
}
