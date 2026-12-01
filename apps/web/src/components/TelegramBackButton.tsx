import { useEffect } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { backButton } from '@telegram-apps/sdk-react';
import { scrollToTop } from '@/components/layout';

// Шаг 32: системная кнопка «Назад» Telegram в шапке Mini App.
// На главных экранах её нет — оттуда некуда возвращаться, Telegram показывает «Закрыть».
const ROOTS = new Set(['/', '/welcome', '/home', '/onboarding', '/p/clients']);

/** Куда вести «Назад», если в приложении ещё нет истории (открыли сразу по ссылке). */
function fallback(path: string): string | null {
  if (ROOTS.has(path)) return null;
  // После практики «Назад» ведёт к Пушку, а не обратно в уже сделанную практику
  if (path === '/done') return '/home';
  if (path.startsWith('/p/')) return '/p/clients';
  return null;
}

/** Можно ли вернуться на предыдущий экран внутри приложения (react-router хранит idx в history.state). */
function hasInAppHistory(): boolean {
  const idx = (window.history.state as { idx?: number } | null)?.idx;
  return typeof idx === 'number' && idx > 0;
}

export function TelegramBackButton() {
  const { pathname } = useLocation();
  const navigate = useNavigate();

  // Новый экран всегда открывается сверху
  useEffect(() => scrollToTop(), [pathname]);

  useEffect(() => {
    const to = fallback(pathname);
    const canGoBack = !ROOTS.has(pathname) && (hasInAppHistory() || to !== null);
    if (!canGoBack) {
      backButton.hide.ifAvailable();
      return;
    }
    backButton.show.ifAvailable();
    const res = backButton.onClick.ifAvailable(() => {
      if (pathname !== '/done' && hasInAppHistory()) navigate(-1);
      else if (to) navigate(to, { replace: true });
    });
    return () => {
      if (res[0]) res[1]();
    };
  }, [pathname, navigate]);

  return null;
}
