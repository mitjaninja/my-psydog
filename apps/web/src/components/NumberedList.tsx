import { cn } from '@/lib/utils';

/** Нумерованный список: цифры в кружках (шаги практик, «С чего начать», «Как выбрать психолога»). */
export function NumberedList({ items, className }: { items: string[]; className?: string }) {
  return (
    <ol className={cn('flex flex-col gap-3', className)}>
      {items.map((t, i) => (
        <li key={i} className="flex items-start gap-3">
          <span
            aria-hidden
            className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-medium"
          >
            {i + 1}
          </span>
          <span className="pt-0.5">{t}</span>
        </li>
      ))}
    </ol>
  );
}
