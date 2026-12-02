import { NEED_IDS, NEEDS, type Need, type NeedScales as Scales } from '@psydog/shared';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { Progress } from '@/components/ui/progress';

/** Мягкие цвета шкал — без красного. */
export const NEED_COLORS: Record<Need, string> = {
  SAFETY: '#9cc5e8',
  AUTONOMY: '#a8d5a2',
  EXPRESSION: '#f2c48d',
  PLAY: '#e6b0d8',
  LIMITS: '#b8b4e8',
};

export function ScaleBar({
  need,
  value,
  linked = false,
}: {
  need: Need;
  value: number;
  linked?: boolean;
}) {
  return (
    <div className={linked ? 'flex flex-col gap-2.5' : 'flex flex-col gap-1.5'}>
      <div
        className={
          linked
            ? 'flex items-center justify-between gap-2 text-base'
            : 'flex items-center justify-between gap-2 text-sm'
        }
      >
        <span className={linked ? 'font-medium' : undefined}>{NEEDS[need].short}</span>
        <span className="flex shrink-0 items-center gap-1 text-sm whitespace-nowrap text-muted-foreground">
          {value === 0 && 'ждёт заботы'}
          {linked && (
            <>
              {value !== 0 && 'практики'}
              <ChevronRight className="size-4" aria-hidden />
            </>
          )}
        </span>
      </div>
      <Progress
        value={value}
        indicatorColor={NEED_COLORS[need]}
        aria-label={NEEDS[need].short}
        className={linked ? 'h-3 bg-background' : 'h-2.5 bg-background'}
      />
    </div>
  );
}

/** Шкалы потребностей. `linked` (шаг 50): каждая шкала — ссылка на практики для этой потребности. */
export function NeedScales({ scales, linked = false }: { scales: Scales; linked?: boolean }) {
  return (
    <div className={linked ? 'flex flex-col' : 'flex flex-col gap-1'}>
      {NEED_IDS.map((n) =>
        linked ? (
          // Шаг 51: каждая потребность — крупная строка без фона, разделены линией; удобно нажимать пальцем
          <Link
            key={n}
            to={`/needs/${n}`}
            aria-label={`${NEEDS[n].short}: практики`}
            className="border-b border-border py-4 transition-colors last:border-0 active:bg-accent/40"
          >
            <ScaleBar need={n} value={scales[n]} linked />
          </Link>
        ) : (
          <div key={n} className="py-1">
            <ScaleBar need={n} value={scales[n]} />
          </div>
        ),
      )}
    </div>
  );
}
