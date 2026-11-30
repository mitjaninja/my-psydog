// Шаг 18 (Ф5): «Психолога пока нет». Пушок работает вместе со специалистом, но человека без психолога
// не бросаем: лист ожидания, «Как выбрать психолога», позже — каталог психологов (P2).
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { NoPsyState } from '@psydog/shared';
import { Character } from '@/components/Character';
import { CrisisButton } from '@/components/CrisisButton';
import { NoteQuote } from '@/components/NoteQuote';
import { Actions, ErrorNote, Hint, Screen } from '@/components/layout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

const KEY = ['guest', 'no-psy'];

function trackScreen(name: 'no_psy_screen' | 'guide_opened') {
  void api('/guest/events', { method: 'POST', body: JSON.stringify({ name }) }).catch(() => {});
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="text-sm tracking-[0.2em] text-muted-foreground uppercase">{children}</p>;
}

function Option({
  title,
  text,
  badge,
  children,
}: {
  title: string;
  text: string;
  badge?: string;
  children?: React.ReactNode;
}) {
  return (
    <Card>
      <CardContent className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between gap-2">
          <p className="text-[28px] leading-[1.05] font-bold">{title}</p>
          {badge && <Badge>{badge}</Badge>}
        </div>
        <Hint className="text-base">{text}</Hint>
        {children}
      </CardContent>
    </Card>
  );
}

export function NoPsy() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const state = useQuery({ queryKey: KEY, queryFn: () => api<NoPsyState>('/guest/no-psy') });
  const join = useMutation({
    mutationFn: () => api<NoPsyState>('/guest/waitlist', { method: 'POST' }),
    onSuccess: (s) => qc.setQueryData(KEY, s),
  });
  useEffect(() => trackScreen('no_psy_screen'), []);

  return (
    <Screen>
      <Eyebrow>Пушок / без психолога</Eyebrow>
      <Character mood="CALM" size={160} />
      <h1 className="mt-2 text-[44px] leading-none font-bold tracking-tight">Психолога пока нет</h1>
      <p className="text-lg">
        Это нормально. Пушок работает вместе со специалистом, чтобы рядом всегда был кто-то живой.
      </p>

      <Option
        title="Лист ожидания"
        text="Напишем, если появится режим без психолога или новые психологи в пилоте."
      >
        {state.data?.waitlistAt ? (
          <p className="text-base">
            Ты в листе ожидания. Пушок напишет в чат, когда будет что рассказать.
          </p>
        ) : (
          <Button
            size="block"
            variant="outline"
            disabled={!state.data || join.isPending}
            onClick={() => join.mutate()}
          >
            Встать в лист ожидания
          </Button>
        )}
        {join.isError && <ErrorNote />}
      </Option>

      <Option
        title="Как выбрать психолога"
        text="Три коротких экрана: методы, на что смотреть, первая встреча."
      >
        <Button size="block" variant="outline" onClick={() => navigate('/how-to-choose')}>
          Читать
        </Button>
      </Option>

      {/* Каталог — P2: пока только анонс, без кнопки */}
      <Option
        title="Психологи с Пушком"
        text="Специалисты, которые уже работают с Пушком."
        badge="скоро"
      />

      <Actions>
        <CrisisButton guest />
      </Actions>
    </Screen>
  );
}

const PAGES: { title: string; items: string[]; note: string }[] = [
  {
    title: 'Какие бывают методы',
    items: [
      'КПТ - про мысли и привычки, часто с домашними заданиями.',
      'Схема-терапия - про глубокие потребности и «внутреннего ребёнка».',
      'Гештальт, психоанализ и другие - про чувства и отношения.',
    ],
    note: 'Метод важен, но не меньше важно, как вам вместе.',
  },
  {
    title: 'На что смотреть',
    items: [
      'Базовое психологическое образование и обучение методу.',
      'Супервизия: специалист обсуждает свою работу с коллегами.',
      'Понятные условия: цена, отмена встреч, конфиденциальность.',
    ],
    note: 'Хороший психолог спокойно отвечает на такие вопросы.',
  },
  {
    title: 'Первая встреча',
    items: [
      'Можно прийти с вопросом «как вы работаете?».',
      'Нормально волноваться и не знать, с чего начать.',
      'Если не откликнулось - можно попробовать другого специалиста.',
    ],
    note: 'Подходит ли психолог, решаешь ты.',
  },
];

export function HowToChoose() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  useEffect(() => trackScreen('guide_opened'), []);
  const page = PAGES[step]!;
  const last = step === PAGES.length - 1;

  return (
    <Screen>
      <div className="flex items-center justify-between">
        <Eyebrow>как выбрать психолога</Eyebrow>
        <Badge>
          {step + 1}/{PAGES.length}
        </Badge>
      </div>
      <div className="flex gap-1.5" aria-hidden>
        {PAGES.map((_, i) => (
          <span
            key={i}
            className={cn(
              'h-[3px] flex-1 rounded-full',
              i <= step ? 'bg-primary' : 'bg-primary/15',
            )}
          />
        ))}
      </div>
      {/* Две строки под заголовок на каждом экране — ничего не прыгает */}
      <h1 className="mt-2 block h-[88px] text-[44px] leading-none font-bold tracking-tight">
        {page.title}
      </h1>
      <ol className="flex flex-col gap-3 text-lg">
        {page.items.map((t, i) => (
          <li key={t} className="flex items-start gap-3">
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
      <NoteQuote>{page.note}</NoteQuote>
      <Character mood="CALM" size={130} />
      <Actions>
        <Button
          size="block"
          onClick={() => (last ? navigate('/no-psy', { replace: true }) : setStep(step + 1))}
        >
          {last ? 'Готово' : 'Дальше'}
        </Button>
        <Button
          size="block"
          variant="ghost"
          className="text-muted-foreground"
          onClick={() => (step === 0 ? navigate(-1) : setStep(step - 1))}
        >
          Назад
        </Button>
      </Actions>
    </Screen>
  );
}
