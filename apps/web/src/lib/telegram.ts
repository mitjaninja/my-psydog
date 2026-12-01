import {
  backButton,
  init,
  isTMA,
  miniApp,
  openTelegramLink,
  retrieveRawInitData,
  swipeBehavior,
  viewport,
} from '@telegram-apps/sdk-react';

let rawInitData: string | undefined;
let insideTelegram = false;

/** Открыто ли приложение как Mini App в Telegram (а не в обычном браузере). */
export function isInsideTelegram(): boolean {
  return insideTelegram;
}

/**
 * Инициализирует SDK внутри Telegram: цвета шапки и фона под палитру Пушка,
 * ready() и раскрытие на весь экран. В обычном браузере ничего не делает.
 */
export function initTelegram(): boolean {
  if (!isTMA()) return false;

  init();
  miniApp.mountSync.ifAvailable();
  miniApp.bindCssVars.ifAvailable();
  // Приложение всегда в светлой палитре Пушка — красим шапку и фон Telegram в неё
  miniApp.setHeaderColor.ifAvailable('#dcebfb');
  miniApp.setBackgroundColor.ifAvailable('#dcebfb');
  miniApp.ready.ifAvailable();
  // Системная кнопка «Назад» в шапке; показываем её на внутренних экранах (TelegramBackButton)
  backButton.mount.ifAvailable();
  // Прокрутка вверх внутри #root не должна сворачивать приложение свайпом вниз
  swipeBehavior.mount.ifAvailable();
  swipeBehavior.disableVertical.ifAvailable();

  const [mounted, mounting] = viewport.mount.ifAvailable();
  if (mounted) {
    void mounting
      .then(() => {
        viewport.expand.ifAvailable();
        // --tg-viewport-stable-height: по ней #root занимает ровно видимую часть экрана
        viewport.bindCssVars.ifAvailable();
      })
      .catch(() => undefined);
  }

  rawInitData = retrieveRawInitData();
  insideTelegram = true;
  return true;
}

/** Ссылку t.me открыть внутри Телеграма (например, «Поделиться»); вне Телеграма — новая вкладка. */
export function openTgLink(url: string) {
  if (openTelegramLink.isAvailable()) openTelegramLink(url);
  else window.open(url, '_blank', 'noopener');
}

/**
 * Заголовки авторизации для API. В Telegram — `tma <initData>`.
 * В dev-браузере — X-Dev-Tg-Id из `?devTgId=` (запоминается в localStorage).
 */
export function authHeaders(): Record<string, string> {
  if (rawInitData) return { Authorization: `tma ${rawInitData}` };
  if (import.meta.env.DEV) {
    const fromQuery = new URLSearchParams(location.search).get('devTgId');
    if (fromQuery) localStorage.setItem('devTgId', fromQuery);
    return { 'X-Dev-Tg-Id': fromQuery ?? localStorage.getItem('devTgId') ?? '1' };
  }
  return {};
}
