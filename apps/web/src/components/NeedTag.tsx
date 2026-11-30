import { NEEDS, type Need } from '@psydog/shared';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

// Свои цвета для каждой потребности — чтобы теги не сливались с датами и друг с другом.
// Мягкие оттенки без красного (правила продукта).
const NEED_TAG_COLORS: Record<Need, { bg: string; fg: string }> = {
  SAFETY: { bg: '#e1ecfb', fg: '#2f5a96' },
  AUTONOMY: { bg: '#e2f2e8', fg: '#2e6e4c' },
  EXPRESSION: { bg: '#fbe4ea', fg: '#a2455a' },
  PLAY: { bg: '#fcefd6', fg: '#8f5b12' },
  LIMITS: { bg: '#ebe5f7', fg: '#5a4690' },
};

export function NeedTag({
  need,
  children,
  className,
}: {
  need: Need;
  children?: React.ReactNode;
  className?: string;
}) {
  const c = NEED_TAG_COLORS[need];
  return (
    <Badge className={cn(className)} style={{ background: c.bg, color: c.fg }}>
      {children ?? NEEDS[need].short}
    </Badge>
  );
}
