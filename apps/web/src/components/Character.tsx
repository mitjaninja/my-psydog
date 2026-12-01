import type { Mood } from '@psydog/shared';
import calm from '@/assets/pushok/04_calm.webp';
import joy from '@/assets/pushok/01_joy.webp';
import sleep from '@/assets/pushok/11_sleep.png';
import surprise from '@/assets/pushok/05_surprise.webp';
import celebration from '@/assets/pushok/13_celebration.png';
import { cn } from '@/lib/utils';
import './character.css';

// Мягкое соответствие: без слёз и злости — Пушок отражает состояние, но не страдает.
// Остальные эмоции набора лежат в assets/pushok на будущее.
export const CHARACTER_IMAGES: Record<Mood, string> = {
  CALM: calm,
  JOYFUL: joy,
  HIDING: sleep,
  SCARED: surprise,
};

const LABELS: Record<Mood, string> = {
  CALM: 'Пушок спокоен',
  JOYFUL: 'Пушок радуется',
  HIDING: 'Пушок прячется',
  SCARED: 'Пушок испуган',
};

/**
 * Персонаж Пушок. Картинки эмоций — WebP 1024px и PNG из assets/pushok, вписаны в квадрат size×size.
 * waving — для приветствия: Пушок поднимает лапки (13_celebration).
 */
export function Character({
  mood = 'CALM',
  size = 160,
  waving = false,
  still = false,
  className = '',
}: {
  mood?: Mood;
  size?: number;
  waving?: boolean;
  /** Без анимации — например, в карточках выбора настроения */
  still?: boolean;
  className?: string;
}) {
  return (
    <img
      src={waving ? celebration : CHARACTER_IMAGES[mood]}
      width={size}
      height={size}
      alt={LABELS[mood]}
      draggable={false}
      className={cn('character mx-auto block object-contain object-bottom select-none', className)}
      data-mood={mood}
      data-waving={waving || undefined}
      data-still={still || undefined}
    />
  );
}
