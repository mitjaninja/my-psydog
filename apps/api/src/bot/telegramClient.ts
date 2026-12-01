// Шаг 26: из российских дата-центров api.telegram.org бывает недоступен. Тогда запросы бота
// к Telegram (и только они) идут через прокси за рубежом — TELEGRAM_PROXY в .env.
// База, приложение и данные клиентов остаются на сервере в России.
import type { ApiClientOptions } from 'grammy';
import { HttpsProxyAgent } from 'https-proxy-agent';
import { SocksProxyAgent } from 'socks-proxy-agent';

/** Агент для node-fetch внутри grammy: http(s):// или socks5(h)://. Пусто — без прокси. */
export function telegramProxyAgent(proxy: string | undefined) {
  if (!proxy) return undefined;
  const url = new URL(proxy);
  if (url.protocol === 'http:' || url.protocol === 'https:') return new HttpsProxyAgent(proxy);
  if (url.protocol === 'socks5:' || url.protocol === 'socks5h:' || url.protocol === 'socks:') {
    return new SocksProxyAgent(proxy);
  }
  throw new Error('TELEGRAM_PROXY: нужен адрес вида http://… или socks5://…');
}

export function telegramClientOptions(proxy: string | undefined): ApiClientOptions {
  const agent = telegramProxyAgent(proxy);
  // node-fetch v2 понимает agent; тип grammy описывает общий fetch, поэтому приводим
  return agent ? { baseFetchConfig: { agent } as ApiClientOptions['baseFetchConfig'] } : {};
}
