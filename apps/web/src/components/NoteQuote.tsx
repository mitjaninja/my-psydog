import { cn } from '@/lib/utils';

/** Заметка клиента: светлый блок с голубой полоской слева, как на канвасе. */
export function NoteQuote({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <p
      className={cn(
        'rounded-2xl border-l-[3px] border-pushok-blue bg-muted px-4 py-3 text-lg leading-normal whitespace-pre-line',
        className,
      )}
    >
      {children}
    </p>
  );
}
