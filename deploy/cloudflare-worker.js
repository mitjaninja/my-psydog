/* global URL, Response, Headers, fetch -- встроены в среду Cloudflare Workers */
// Cloudflare Worker — посредник между сервером Пушка (РФ) и Telegram Bot API (шаг 27).
// Нужен, когда с сервера недоступен api.telegram.org. Через него идут только запросы бота;
// база и данные клиентов остаются на сервере в России.
//
// Как поставить: Cloudflare → Workers & Pages → Create → Worker → вставить этот код → Deploy.
// В Settings → Variables добавить BOT_ID = число до двоеточия в токене бота (не весь токен!).
// Адрес воркера (https://…workers.dev) вписать в .env сервера: TELEGRAM_API_ROOT=https://…
//
// Пропускает только запросы этого бота — чужие боты им воспользоваться не смогут.

const TELEGRAM = 'https://api.telegram.org';

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const botId = String(env.BOT_ID ?? '').trim();
    if (!/^\d+$/.test(botId)) {
      return new Response('BOT_ID не задан в настройках воркера', { status: 500 });
    }
    const ours =
      url.pathname.startsWith(`/bot${botId}:`) || url.pathname.startsWith(`/file/bot${botId}:`);
    if (!ours) return new Response('Not found', { status: 404 });

    const headers = new Headers(request.headers);
    headers.delete('host');
    const hasBody = request.method !== 'GET' && request.method !== 'HEAD';
    return fetch(TELEGRAM + url.pathname + url.search, {
      method: request.method,
      headers,
      body: hasBody ? request.body : undefined,
    });
  },
};
