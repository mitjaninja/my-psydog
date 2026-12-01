// Username бота: при сборке на сервере — из BOT_USERNAME в .env (Dockerfile → VITE_BOT_USERNAME).
export const BOT_USERNAME = import.meta.env.VITE_BOT_USERNAME || 'pushok_care_bot';

// Метка из ссылки (inv_…, gift, cl_…) — переносим в Telegram, только безопасные символы
const START_PARAM_RE = /^[A-Za-z0-9_-]{1,64}$/;

/**
 * Ссылка на бота в Telegram с той же меткой, если она была (шаг 48: через ?start= —
 * ссылка /app работает, только если в BotFather заведено приложение с этим коротким именем).
 */
export function telegramAppLink(startParam: string | null): string {
  const base = `https://t.me/${BOT_USERNAME}`;
  return startParam && START_PARAM_RE.test(startParam) ? `${base}?start=${startParam}` : base;
}
