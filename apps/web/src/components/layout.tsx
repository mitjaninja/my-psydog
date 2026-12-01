import { useEffect, type ReactNode } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { TabBar } from '@/components/TabBar';
import { cn } from '@/lib/utils';

/** Прокрутить экран наверх (прокручивается #root, а не окно — см. index.css). */
export function scrollToTop() {
  document.getElementById('root')?.scrollTo({ top: 0 });
}

/** Сбрасывать прокрутку наверх при смене шага внутри одного экрана. */
export function useScrollTopOn(dep: unknown) {
  useEffect(() => scrollToTop(), [dep]);
}

export function Screen({
  children,
  title,
  className,
  tabs,
}: {
  children: ReactNode;
  title?: ReactNode;
  className?: string;
  /** Нижний таббар роли — на главных экранах клиента и психолога */
  tabs?: 'client' | 'psy';
}) {
  return (
    <main
      data-tabs={tabs ? '' : undefined}
      className={cn(
        'group/screen mx-auto flex min-h-full max-w-md flex-col gap-4 px-5 pt-5 pb-7',
        className,
      )}
    >
      {title && <h1 className="mt-2 text-[44px] leading-none font-bold tracking-tight">{title}</h1>}
      {children}
      {tabs && <TabBar role={tabs} />}
    </main>
  );
}

export function Hint({ children, className }: { children: ReactNode; className?: string }) {
  return <p className={cn('text-sm text-muted-foreground', className)}>{children}</p>;
}

export function Loading() {
  return (
    <Screen>
      <Skeleton className="h-8 w-2/3" />
      <Skeleton className="mx-auto size-40 rounded-full" />
      <Skeleton className="h-12 w-full" />
      <Skeleton className="h-40 w-full" />
    </Screen>
  );
}

export function ErrorNote({
  children = 'Что-то пошло не так. Попробуй ещё раз чуть позже.',
}: {
  children?: ReactNode;
}) {
  return <Hint>{children}</Hint>;
}

/**
 * Нижняя зона экрана с основными действиями. Закреплена снизу: при прокрутке длинного экрана
 * «Готово», «Дальше», «Назад» всегда под рукой, а контент мягко уходит под неё (затухание сверху).
 * На экранах с таббаром — обычный блок: таббар уже закреплён снизу, кнопки не ложатся поверх.
 */
export function Actions({ children }: { children: ReactNode }) {
  return (
    <div
      className={cn(
        'sticky bottom-0 z-10 -mx-5 mt-auto -mb-7 flex flex-col gap-2 bg-background px-5 pt-4',
        'pb-[max(28px,env(safe-area-inset-bottom))]',
        'before:pointer-events-none before:absolute before:inset-x-0 before:-top-6 before:h-6',
        'before:bg-linear-to-t before:from-background before:to-transparent',
        'group-data-[tabs]/screen:static group-data-[tabs]/screen:mx-0 group-data-[tabs]/screen:mb-0',
        'group-data-[tabs]/screen:bg-transparent group-data-[tabs]/screen:px-0 group-data-[tabs]/screen:pb-0',
        'group-data-[tabs]/screen:before:hidden',
      )}
    >
      {children}
    </div>
  );
}
