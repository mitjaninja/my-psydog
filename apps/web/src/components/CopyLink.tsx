import { useEffect, useState } from 'react';
import { hapticFeedback } from '@telegram-apps/sdk-react';
import { Check, Copy } from 'lucide-react';
import { cn } from '@/lib/utils';

/** Скопировать текст: Clipboard API, а если WebView его не даёт — через скрытое поле. */
async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    ta.remove();
    return ok;
  }
}

/**
 * Шаг 39: ссылка, которую можно скопировать одним нажатием. После копирования —
 * всплывающая сверху подсказка «Ссылка скопирована» и лёгкий отклик вибрацией в Telegram.
 */
export function CopyLink({ link, className }: { link: string; className?: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const t = setTimeout(() => setCopied(false), 1800);
    return () => clearTimeout(t);
  }, [copied]);

  return (
    <button
      type="button"
      onClick={async () => {
        if (await copyText(link)) {
          setCopied(true);
          hapticFeedback.notificationOccurred.ifAvailable('success');
        }
      }}
      aria-label="Скопировать ссылку"
      className={cn(
        'relative flex w-full items-center gap-3 rounded-2xl bg-accent/60 px-3.5 py-3 text-left transition-colors active:bg-accent',
        className,
      )}
    >
      <span className="min-w-0 flex-1 font-mono text-sm break-all">
        {link.replace('https://', '')}
      </span>
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-card">
        {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
      </span>
      <span
        role="status"
        aria-live="polite"
        className={cn(
          // fixed: карточки обрезают всё, что выходит за их край
          'pointer-events-none fixed top-4 left-1/2 z-50 -translate-x-1/2 rounded-full bg-primary px-4 py-2 text-base whitespace-nowrap text-primary-foreground shadow-md transition-all duration-200',
          copied ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0',
        )}
      >
        {copied ? 'Ссылка скопирована' : ''}
      </span>
    </button>
  );
}
