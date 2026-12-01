// Шаги 26–27: из российских дата-центров api.telegram.org бывает недоступен. Тогда запросы бота
// к Telegram (и только они) идут через посредника: прокси за рубежом (TELEGRAM_PROXY) или
// Cloudflare Worker, который пересылает их в Telegram (TELEGRAM_API_ROOT).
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

export interface TelegramRoute {
  /** http(s):// или socks5:// — прокси для запросов к Telegram. */
  proxy?: string;
  /** Адрес вместо https://api.telegram.org, например Cloudflare Worker. */
  apiRoot?: string;
}

export function telegramApiRoot(apiRoot: string | undefined) {
  if (!apiRoot) return undefined;
  const url = new URL(apiRoot);
  if (url.protocol !== 'https:') throw new Error('TELEGRAM_API_ROOT: нужен адрес https://…');
  // grammy сам добавляет /bot<токен>/<метод> — убираем хвостовой слэш
  return url.toString().replace(/\/+$/, '');
}

export function telegramClientOptions(route: TelegramRoute = {}): ApiClientOptions {
  const agent = telegramProxyAgent(route.proxy);
  const apiRoot = telegramApiRoot(route.apiRoot);
  return {
    ...(apiRoot ? { apiRoot } : {}),
    // node-fetch v2 понимает agent; тип grammy описывает общий fetch, поэтому приводим
    ...(agent ? { baseFetchConfig: { agent } as ApiClientOptions['baseFetchConfig'] } : {}),
  };
}
