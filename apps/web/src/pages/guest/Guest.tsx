// Шаг 16 (Ф3): практика в подарок без приглашения. Канвас: «Гость · знакомство / практика /
// после практики / что дальше». Ничего о состоянии не храним, поэтому без согласий и без заметки.
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { GuestState } from '@psydog/shared';
import { Character } from '@/components/Character';
import { CrisisButton } from '@/components/CrisisButton';
import { ScaleBar } from '@/components/NeedScales';
import { NeedTag } from '@/components/NeedTag';
import { PracticeInput } from '@/components/PracticeInput';
import { Actions, ErrorNote, Hint, Loading, Screen } from '@/components/layout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/lib/api';
import { formatDayMonth } from '@/lib/format';

const KEY = ['guest'];
const noop = () => undefined;

function useGuest() {
  return useQuery({ queryKey: KEY, queryFn: () => api<GuestState>('/guest') });
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="text-sm tracking-[0.2em] text-muted-foreground uppercase">{children}</p>;
}

export function GuestHello() {
  const guest = useGuest();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const open = useMutation({
    mutationFn: () => api<GuestState>('/guest/open', { method: 'POST' }),
    onSuccess: (s) => {
      qc.setQueryData(KEY, s);
      navigate('/guest/practice');
    },
  });

  if (guest.isPending) return <Loading />;
  const s = guest.data;

  return (
    <Screen>
      <Eyebrow>Пушок / в подарок</Eyebrow>
      <Character mood="JOYFUL" waving size={230} className="mt-4" />
      <h1 className="mt-2 text-[44px] leading-none font-bold tracking-tight">Привет! Это Пушок</h1>
      {!s ? (
        <ErrorNote />
      ) : s.available ? (
        <p className="text-lg">
          Давай сделаем одну маленькую практику вместе. Ничего не нужно заполнять.
        </p>
      ) : (
        // Подарок на этой неделе уже был или все подарки открыты — без упрёков, просто как есть
        <p className="text-lg">
          {s.nextAt
            ? `Следующая практика в подарок откроется ${formatDayMonth(s.nextAt.slice(0, 10))}. Пушок будет ждать.`
            : 'Подарочные практики уже открыты. Дальше можно познакомиться с Пушком по-настоящему.'}
        </p>
      )}
      <Actions>
        {s?.available ? (
          <Button size="block" disabled={open.isPending} onClick={() => open.mutate()}>
            Давай
          </Button>
        ) : (
          s && (
            <Button size="block" onClick={() => navigate('/guest/next')}>
              Что дальше
            </Button>
          )
        )}
        {open.isError && <ErrorNote />}
        <CrisisButton guest />
      </Actions>
    </Screen>
  );
}

export function GuestPractice() {
  const guest = useGuest();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const done = useMutation({
    mutationFn: () => api<GuestState>('/guest/complete', { method: 'POST' }),
    onSuccess: (s) => {
      qc.setQueryData(KEY, s);
      navigate('/guest/done', { replace: true });
    },
  });

  if (guest.isPending) return <Loading />;
  if (!guest.data)
    return (
      <Screen>
        <ErrorNote />
      </Screen>
    );
  const p = guest.data.practice;

  return (
    <Screen>
      <div className="flex items-center justify-between gap-2">
        <div className="flex gap-2">
          <NeedTag need={p.need} />
          <Badge>{p.durationMin} мин</Badge>
        </div>
        <Eyebrow>в подарок</Eyebrow>
      </div>
      <h1 className="mt-2 text-[56px] leading-[0.92] font-bold tracking-tight">{p.title}</h1>
      <p className="text-lg">{p.summary}</p>
      <Card className="text-lg">
        <CardContent>
          <ol className="flex list-decimal flex-col gap-2 pl-5">
            {p.steps.map((step, i) => (
              <li key={i}>{step}</li>
            ))}
          </ol>
        </CardContent>
      </Card>
      {/* Только таймер: заметку в гостевом режиме не пишем и не храним */}
      <PracticeInput practice={p} onChange={noop} noNote />
      <Actions>
        <Button size="block" disabled={done.isPending} onClick={() => done.mutate()}>
          Готово
        </Button>
        {done.isError && <ErrorNote />}
        <CrisisButton guest />
      </Actions>
    </Screen>
  );
}

export function GuestDone() {
  const guest = useGuest();
  const navigate = useNavigate();
  // Полоска без чисел и без истории: просто видно, что Пушку стало лучше
  const [value, setValue] = useState(35);
  useEffect(() => {
    const t = window.setTimeout(() => setValue(60), 300);
    return () => window.clearTimeout(t);
  }, []);

  return (
    <Screen>
      <Character mood="JOYFUL" size={220} />
      <p className="mt-2 text-[36px] leading-none font-bold">Пушку стало чуть радостнее</p>
      <Card>
        <CardContent>
          <ScaleBar need={guest.data?.practice.need ?? 'PLAY'} value={value} />
        </CardContent>
      </Card>
      <Actions>
        <Button size="block" onClick={() => navigate('/guest/next', { replace: true })}>
          Дальше
        </Button>
        <CrisisButton guest />
      </Actions>
    </Screen>
  );
}

export function GuestNext() {
  const navigate = useNavigate();
  // Шаг 25: Пушок может жить у человека и без психолога — начать сразу, позвать своего психолога
  // или открыть кабинет психолога
  return (
    <Screen>
      <Eyebrow>Пушок / что дальше</Eyebrow>
      <Character mood="CALM" size={160} />
      <h1 className="mt-2 text-[44px] leading-none font-bold tracking-tight">
        Пушок рад, что ты заглянул(а)
      </h1>
      <p className="text-lg">
        Хочешь, чтобы он жил у тебя? Можно начать сразу - самому или вместе со своим психологом.
      </p>
      <div className="flex flex-col gap-2">
        <Button size="block" onClick={() => navigate('/start-solo')}>
          Познакомиться с Пушком
        </Button>
        <Button size="block" variant="outline" onClick={() => navigate('/show-psy')}>
          У меня есть психолог
        </Button>
        <Button
          size="block"
          variant="outline"
          onClick={() => navigate('/welcome', { state: { psychologist: true } })}
        >
          Я психолог
        </Button>
      </div>
      <Hint className="text-center">Это приложение не заменяет терапию и экстренную помощь.</Hint>
      <Actions>
        <CrisisButton guest />
      </Actions>
    </Screen>
  );
}
