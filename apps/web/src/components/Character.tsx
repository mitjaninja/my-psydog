import type { Mood } from '@psydog/shared';
import calm from '@/assets/pushok/04_calm.svg';
import happy from '@/assets/pushok/01_happy.svg';
import sleepy from '@/assets/pushok/11_sleepy.svg';
import surprised from '@/assets/pushok/05_surprised.svg';
import './character.css';

// Мягкое соответствие: без слёз и злости — Пушок отражает состояние, но не страдает.
// Остальные эмоции набора лежат в assets/pushok на будущее.
const IMAGES: Record<Mood, string> = {
  CALM: calm,
  JOYFUL: happy,
  HIDING: sleepy,
  SCARED: surprised,
};

const LABELS: Record<Mood, string> = {
  CALM: 'Пушок спокоен',
  JOYFUL: 'Пушок радуется',
  HIDING: 'Пушок прячется',
  SCARED: 'Пушок испуган',
};

/**
 * Персонаж Пушок. Картинки эмоций — SVG из assets/pushok.
 * waving — для приветствия: Пушок радуется и покачивается.
 */
export function Character({
  mood = 'CALM',
  size = 160,
  waving = false,
  className = '',
}: {
  mood?: Mood;
  size?: number;
  waving?: boolean;
  className?: string;
}) {
  return (
    <img
      src={IMAGES[mood]}
      width={size}
      height={size}
      alt={LABELS[mood]}
      draggable={false}
      className={`character mx-auto block select-none ${className}`}
      data-mood={mood}
      data-waving={waving || undefined}
    />
  );
}
