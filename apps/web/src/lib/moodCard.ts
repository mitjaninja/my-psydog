// Шаг 22 (Ф9): картинка 1080×1920 для сторис — Пушок в настроении, подпись, адрес бота.
// На картинке нет потребностей, заметок, имени психолога и отметки «тяжело».
import type { Mood } from '@psydog/shared';
import { CHARACTER_IMAGES } from '@/components/Character';

export type ShareMood = Exclude<Mood, 'SCARED'>;

/** Для «испуган» делиться не предлагаем — человеку в трудный момент не до сторис. */
export const SHARE_MOODS: { mood: ShareMood; word: string }[] = [
  { mood: 'CALM', word: 'спокоен' },
  { mood: 'JOYFUL', word: 'радуется' },
  { mood: 'HIDING', word: 'хочет спрятаться' },
];

export const BOT_HANDLE = `@${import.meta.env.VITE_BOT_USERNAME || 'pushok_care_bot'}`;

export const W = 1080;
export const H = 1920;
const FONT = '"Onest Variable", Onest, sans-serif';

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/** Перенос подписи по словам в пределах ширины. */
function lines(ctx: CanvasRenderingContext2D, text: string, max: number) {
  const out: string[] = [];
  let cur = '';
  for (const word of text.split(' ')) {
    const next = cur ? `${cur} ${word}` : word;
    if (ctx.measureText(next).width > max && cur) {
      out.push(cur);
      cur = word;
    } else cur = next;
  }
  if (cur) out.push(cur);
  return out;
}

export async function renderMoodCard(mood: ShareMood, withCaption: boolean): Promise<Blob> {
  await Promise.all([
    document.fonts.load(`700 104px ${FONT}`),
    document.fonts.load(`400 48px ${FONT}`),
  ]).catch(() => undefined);
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d')!;

  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#dcebfb');
  bg.addColorStop(1, '#b0d1f5');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(36,70,111,0.8)';
  ctx.font = `500 48px ${FONT}`;
  ctx.letterSpacing = '10px';
  ctx.fillText('ПУШОК', W / 2, 190);
  ctx.letterSpacing = '0px';

  const img = await loadImage(CHARACTER_IMAGES[mood]);
  const size = 760;
  const word = SHARE_MOODS.find((m) => m.mood === mood)!.word;
  ctx.font = `700 104px ${FONT}`;
  const caption = withCaption ? ['Пушок сегодня', ...lines(ctx, word, W - 160)] : [];
  const lineH = 116;
  const block = size + (caption.length ? 48 + caption.length * lineH : 0);
  const top = (H - block) / 2;
  const scale = Math.min(size / img.width, size / img.height);
  const iw = img.width * scale;
  const ih = img.height * scale;
  ctx.drawImage(img, (W - iw) / 2, top + (size - ih), iw, ih);

  ctx.fillStyle = '#24466f';
  caption.forEach((l, i) => ctx.fillText(l, W / 2, top + size + 48 + (i + 1) * lineH - 20));

  ctx.fillStyle = 'rgba(36,70,111,0.8)';
  ctx.font = `400 48px ${FONT}`;
  ctx.fillText(BOT_HANDLE, W / 2, H - 150);

  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/png'),
  );
}
