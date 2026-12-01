// Шаг 20 (Ф10): опрос пилота — три вопроса, «Спасибо, что сказал(а)» при «часто» про вину,
// согласие на анонимную цитату (по умолчанию ничего не выбрано). Ответы психолог не видит.
import { useState } from 'react';
import { Navigate, useLocation, useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import type { GuiltAnswer, SurveyAnswerBody, SurveyAnswerResponse } from '@psydog/shared';
import { Character } from '@/components/Character';
import { Actions, ErrorNote, Hint, Screen, useScrollTopOn } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';

const CHECK = `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#f2a7b3"/><path fill="#fff" d="M16.03 8.97a.75.75 0 0 1 0 1.06l-5 5a.75.75 0 0 1-1.06 0l-2-2a.75.75 0 1 1 1.06-1.06l1.47 1.47 4.47-4.47a.75.75 0 0 1 1.06 0Z"/></svg>`;
const HEART_HAND = `<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><path d="M7 4.83C7 6.38 8.73 8.01 10.15 9.09c.8.6 1.2.91 1.85.91s1.05-.3 1.85-.91C15.27 8.01 17 6.38 17 4.83c0-2.79-2.75-3.83-5-1.68C9.75 1 7 2.04 7 4.83Z"/><path opacity=".5" d="M6.26 21.39H6c-.94 0-1.41 0-1.7-.3-.3-.29-.3-.76-.3-1.7v-1.11c0-.52 0-.78.13-1.01.13-.23.34-.35.74-.58 2.64-1.54 6.4-2.4 8.9-.91.17.1.32.22.45.37.56.63.52 1.57-.13 2.13-.13.12-.28.21-.42.24.12-.01.23-.03.34-.05.91-.15 1.68-.63 2.38-1.16l1.8-1.37c.64-.48 1.59-.48 2.22 0 .58.43.75 1.15.39 1.73-.42.68-1.02 1.55-1.59 2.08-.57.53-1.43 1-2.12 1.34-.77.37-1.62.59-2.49.73-1.76.28-3.59.24-5.33-.12-.98-.2-2-.31-3.02-.31Z"/></g></svg>`;

const Svg = ({ svg }: { svg: string }) => (
  <span className="flex shrink-0" aria-hidden dangerouslySetInnerHTML={{ __html: svg }} />
);

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="text-sm tracking-[0.2em] text-muted-foreground uppercase">{children}</p>;
}

const GUILT: { id: GuiltAnswer; label: string }[] = [
  { id: 'NEVER', label: 'Никогда' },
  { id: 'SOMETIMES', label: 'Иногда' },
  { id: 'OFTEN', label: 'Часто' },
];

function Choice<T extends string | number>({
  options,
  value,
  onChange,
  label,
}: {
  options: { id: T; label: string }[];
  value: T | null;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="radiogroup" aria-label={label} className="flex gap-2">
      {options.map((o) => (
        <Button
          key={o.id}
          role="radio"
          aria-checked={value === o.id}
          variant={value === o.id ? 'default' : 'outline'}
          size="lg"
          className="h-14 flex-1 px-0 text-[17px]"
          onClick={() => onChange(o.id)}
        >
          {o.label}
        </Button>
      ))}
    </div>
  );
}

function useWave() {
  const w = Number(useParams().wave);
  return w === 14 || w === 28 ? w : null;
}

export function Survey() {
  const wave = useWave();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const [step, setStep] = useState(0);
  useScrollTopOn(step);
  const [guilt, setGuilt] = useState<GuiltAnswer | null>(null);
  const [ease, setEase] = useState<number | null>(null);
  const [change, setChange] = useState('');

  const snooze = useMutation({
    mutationFn: () =>
      api('/client/survey/snooze', { method: 'POST', body: JSON.stringify({ wave }) }),
    onSettled: async () => {
      await qc.invalidateQueries({ queryKey: ['client', 'home'] });
      navigate('/home', { replace: true });
    },
  });
  const submit = useMutation({
    mutationFn: () => {
      const body: SurveyAnswerBody = {
        wave: wave!,
        guilt: guilt!,
        ease: ease!,
        change: change.trim() || undefined,
      };
      return api<SurveyAnswerResponse>('/client/survey', {
        method: 'POST',
        body: JSON.stringify(body),
      });
    },
    onSuccess: async (r) => {
      await qc.invalidateQueries({ queryKey: ['client', 'home'] });
      const next = r.guiltOften ? 'guilt' : r.askQuote ? 'quote' : null;
      navigate(next ? `/survey/${wave}/${next}` : '/home', {
        replace: true,
        state: { askQuote: r.askQuote },
      });
    },
  });

  if (!wave) return <Navigate to="/home" replace />;
  const canNext = step === 0 ? guilt !== null : step === 1 ? ease !== null : true;

  return (
    <Screen>
      <div className="flex items-center justify-between">
        <Eyebrow>Пушок / как тебе</Eyebrow>
        <span className="rounded-full bg-accent px-2.5 py-1 text-sm font-medium">{step + 1}/3</span>
      </div>
      <div className="flex gap-1.5" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className={cn(
              'h-[3px] flex-1 rounded-full',
              i <= step ? 'bg-primary' : 'bg-primary/15',
            )}
          />
        ))}
      </div>
      <Character mood="CALM" size={130} />

      {step === 0 && (
        <div className="flex flex-col gap-3.5">
          <p className="text-[28px] leading-[1.05] font-bold">
            Бывает ли, что Пушок вызывает чувство вины?
          </p>
          <Choice options={GUILT} value={guilt} onChange={setGuilt} label="Чувство вины" />
        </div>
      )}
      {step === 1 && (
        <div className="flex flex-col gap-3.5">
          <p className="text-[28px] leading-[1.05] font-bold">
            Насколько тебе легче делать практики?
          </p>
          <Choice
            options={[1, 2, 3, 4, 5].map((n) => ({ id: n, label: String(n) }))}
            value={ease}
            onChange={setEase}
            label="Насколько легче, от 1 до 5"
          />
          <div className="flex justify-between text-sm text-muted-foreground">
            <span>не легче</span>
            <span>намного легче</span>
          </div>
        </div>
      )}
      {step === 2 && (
        <div className="flex flex-col gap-3.5">
          <p className="text-[28px] leading-[1.05] font-bold">Что бы ты поменял(а)?</p>
          <Hint className="text-base">Необязательно. Можно пропустить.</Hint>
          <Textarea
            aria-label="Что бы ты поменял(а)"
            maxLength={2000}
            className="min-h-30 text-lg"
            value={change}
            onChange={(e) => setChange(e.target.value)}
          />
        </div>
      )}

      <Hint className="text-center text-base">Ответы не видит психолог.</Hint>
      <Actions>
        <Button
          size="block"
          disabled={!canNext || submit.isPending}
          onClick={() => (step < 2 ? setStep(step + 1) : submit.mutate())}
        >
          {step < 2 ? 'Дальше' : 'Готово'}
        </Button>
        {submit.isError && <ErrorNote />}
        <Button
          size="block"
          variant="ghost"
          className="text-muted-foreground"
          disabled={snooze.isPending}
          onClick={() => snooze.mutate()}
        >
          Не сейчас
        </Button>
      </Actions>
    </Screen>
  );
}

export function SurveyGuilt() {
  const wave = useWave();
  const navigate = useNavigate();
  const askQuote = (useLocation().state as { askQuote?: boolean } | null)?.askQuote;
  return (
    <Screen>
      <Eyebrow>Пушок / как тебе</Eyebrow>
      <Character mood="CALM" size={190} className="mt-4" />
      <h1 className="mt-2 text-[44px] leading-none font-bold tracking-tight">
        Спасибо, что сказал(а)
      </h1>
      <p className="text-lg">
        Пушок совсем не хочет, чтобы из-за него было тяжело. Пропускать можно - он не обижается и
        ничего не теряет.
      </p>
      <Card>
        <CardContent className="flex items-start gap-3 text-base">
          <span className="text-primary">
            <Svg svg={HEART_HAND} />
          </span>
          Если хочется, это можно обсудить с психологом на встрече. Сам психолог твой ответ не
          видит.
        </CardContent>
      </Card>
      <Actions>
        <Button
          size="block"
          onClick={() => navigate(askQuote ? `/survey/${wave}/quote` : '/home', { replace: true })}
        >
          Дальше
        </Button>
      </Actions>
    </Screen>
  );
}

const QUOTE_POINTS = [
  'Только дословно и анонимно: без имени и деталей жизни.',
  'Психолог об этом не узнает.',
  'Согласие можно отозвать в настройках в любой момент.',
];

export function SurveyQuote() {
  const wave = useWave();
  const navigate = useNavigate();
  // По умолчанию ничего не выбрано; «Готово» без выбора — это «нет»
  const [consent, setConsent] = useState<boolean | null>(null);
  const save = useMutation({
    mutationFn: async () => {
      if (consent !== null) {
        await api('/client/survey/quote', {
          method: 'POST',
          body: JSON.stringify({ wave, consent }),
        });
      }
    },
    onSuccess: () => navigate('/home', { replace: true }),
  });
  return (
    <Screen>
      <Eyebrow>Пушок / как тебе</Eyebrow>
      <h1 className="mt-2 text-[44px] leading-none font-bold tracking-tight">
        Можно процитировать тебя?
      </h1>
      <p className="text-lg">
        Мы хотели бы показать твой ответ в блоге и материалах Пушка - чтобы другие поняли, каково
        это.
      </p>
      <Card>
        <CardContent>
          <ul className="flex flex-col gap-2.5 text-base">
            {QUOTE_POINTS.map((p) => (
              <li key={p} className="flex items-start gap-2.5">
                <Svg svg={CHECK} />
                {p}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
      <div role="radiogroup" aria-label="Согласие на цитату" className="flex flex-col gap-2.5">
        {[
          { v: true, label: 'Да, анонимно' },
          { v: false, label: 'Нет' },
        ].map((o) => (
          <button
            key={o.label}
            type="button"
            role="radio"
            aria-checked={consent === o.v}
            onClick={() => setConsent(o.v)}
            className="flex min-h-13 items-center gap-3 rounded-[32px] bg-card px-4 text-left text-lg"
          >
            <span
              aria-hidden
              className={cn(
                'flex size-[22px] shrink-0 items-center justify-center rounded-full border-2 border-primary',
                consent === o.v && 'bg-primary',
              )}
            >
              {consent === o.v && <span className="size-2 rounded-full bg-white" />}
            </span>
            {o.label}
          </button>
        ))}
      </div>
      <Actions>
        <Button size="block" disabled={save.isPending} onClick={() => save.mutate()}>
          Готово
        </Button>
        {save.isError && <ErrorNote />}
      </Actions>
    </Screen>
  );
}
