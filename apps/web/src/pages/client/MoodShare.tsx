// Шаг 22 (Ф9): «Поделиться настроением» — картинка для сторис без личных данных. Без бонусов за шеринг.
import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import type { Mood } from '@psydog/shared';
import { Actions, ErrorNote, Hint, Screen } from '@/components/layout';
import { SHARE_ICON } from '@/components/MoodShareButton';
import { Button } from '@/components/ui/button';
import { api } from '@/lib/api';
import { isInsideTelegram } from '@/lib/telegram';
import { renderMoodCard, SHARE_MOODS, type ShareMood } from '@/lib/moodCard';
import { cn } from '@/lib/utils';

function track(name: 'mood_card_opened' | 'mood_card_shared') {
  void api('/client/events', { method: 'POST', body: JSON.stringify({ name }) }).catch(() => {});
}

// В Telegram (особенно на iPhone) скачивание через <a download> открывает саму картинку
// вместо приложения, и вернуться оттуда нельзя. Поэтому в Telegram показываем картинку
// внутри приложения: её можно сохранить долгим нажатием.
const canDownloadDirectly = () => import.meta.env.DEV || !isInsideTelegram();

function download(blob: Blob) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'pushok.png';
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function MoodShare() {
  const initial = (useLocation().state as { mood?: Mood } | null)?.mood;
  const [mood, setMood] = useState<ShareMood>(initial && initial !== 'SCARED' ? initial : 'CALM');
  const [withCaption, setWithCaption] = useState(true);
  const [preview, setPreview] = useState<string | null>(null);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [error, setError] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => track('mood_card_opened'), []);
  useEffect(() => {
    let url: string | null = null;
    let alive = true;
    renderMoodCard(mood, withCaption)
      .then((b) => {
        if (!alive) return;
        url = URL.createObjectURL(b);
        setBlob(b);
        setPreview(url);
      })
      .catch(() => setError(true));
    return () => {
      alive = false;
      if (url) URL.revokeObjectURL(url);
    };
  }, [mood, withCaption]);

  // «Испуган» сюда не попадает — на всякий случай не показываем экран
  if (initial === 'SCARED') return <Navigate to="/home" replace />;

  const share = async () => {
    if (!blob) return;
    const file = new File([blob], 'pushok.png', { type: 'image/png' });
    track('mood_card_shared');
    if (navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file] }).catch(() => undefined);
    } else save();
  };

  const save = () => {
    if (!blob) return;
    if (canDownloadDirectly()) download(blob);
    else setSaving(true);
  };

  if (saving && preview) {
    return (
      <Screen>
        <h1 className="mt-2 text-[38px] leading-none font-bold tracking-tight">Сохрани картинку</h1>
        <Hint className="text-base">
          Нажми на картинку и подержи, затем выбери «Сохранить». На компьютере - правая кнопка мыши.
        </Hint>
        <img
          src={preview}
          alt="Картинка для сторис"
          className="mx-auto w-[260px] rounded-xl shadow-[0_10px_40px_rgba(36,70,111,0.25)] [-webkit-touch-callout:default]"
        />
        <Actions>
          <Button size="block" onClick={() => setSaving(false)}>
            Готово
          </Button>
        </Actions>
      </Screen>
    );
  }

  return (
    <Screen>
      <p className="text-sm tracking-[0.2em] text-muted-foreground uppercase">Пушок / сторис</p>
      <h1 className="mt-2 text-[38px] leading-none font-bold tracking-tight">
        Поделиться настроением
      </h1>
      <div className="mx-auto aspect-[9/16] w-[220px] overflow-hidden rounded-xl bg-muted shadow-[0_10px_40px_rgba(36,70,111,0.25)]">
        {preview && (
          <img src={preview} alt="Картинка для сторис" className="size-full object-cover" />
        )}
      </div>
      <div
        role="radiogroup"
        aria-label="Настроение"
        className="flex flex-wrap justify-center gap-1.5"
      >
        {SHARE_MOODS.map((m) => (
          <Button
            key={m.mood}
            role="radio"
            aria-checked={mood === m.mood}
            variant={mood === m.mood ? 'default' : 'outline'}
            size="sm"
            className="h-9 px-3 text-[15px]"
            onClick={() => setMood(m.mood)}
          >
            {m.word}
          </Button>
        ))}
      </div>
      <div role="tablist" className="grid grid-cols-2 gap-1.5 rounded-[32px] bg-primary/5 p-1">
        {[
          { v: true, label: 'С подписью' },
          { v: false, label: 'Без подписи' },
        ].map((c) => (
          <button
            key={c.label}
            type="button"
            role="tab"
            aria-selected={withCaption === c.v}
            onClick={() => setWithCaption(c.v)}
            className={cn(
              'h-12 rounded-full text-base',
              withCaption === c.v ? 'bg-primary text-primary-foreground' : 'text-primary',
            )}
          >
            {c.label}
          </button>
        ))}
      </div>
      <Hint className="text-center text-base">
        На картинке нет потребностей, заметок и имени психолога.
      </Hint>
      {error && <ErrorNote />}
      <Actions>
        <div className="grid grid-cols-2 gap-2">
          <Button
            size="block"
            variant="outline"
            disabled={!blob}
            onClick={() => {
              save();
              track('mood_card_shared');
            }}
          >
            Сохранить
          </Button>
          <Button size="block" disabled={!blob} onClick={() => void share()}>
            <span className="flex" aria-hidden dangerouslySetInnerHTML={{ __html: SHARE_ICON }} />
            Поделиться
          </Button>
        </div>
        <Button asChild variant="ghost" size="block" className="text-muted-foreground">
          <Link to="/home">Вернуться к Пушку</Link>
        </Button>
      </Actions>
    </Screen>
  );
}
