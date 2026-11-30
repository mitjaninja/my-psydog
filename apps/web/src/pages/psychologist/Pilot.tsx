// Шаг 23 (Ф7): пилот для психологов — «Добро пожаловать», «С чего начать», «Пилот заканчивается»
// и сообщение о лимите. Тарифов и оплаты пока нет: обещаем только то, что правда.
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { PsyPilotState } from '@psydog/shared';
import { Character } from '@/components/Character';
import { Actions, Hint, Loading, Screen } from '@/components/layout';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/lib/api';
import { plural } from '@/lib/format';

const CHECK = `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#f2a7b3"/><path fill="#fff" d="M16.03 8.97a.75.75 0 0 1 0 1.06l-5 5a.75.75 0 0 1-1.06 0l-2-2a.75.75 0 1 1 1.06-1.06l1.47 1.47 4.47-4.47a.75.75 0 0 1 1.06 0Z"/></svg>`;
const SHIELD = `<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><path opacity=".5" d="M3.38 5.08C3 5.62 3 7.22 3 10.42v1.57c0 5.64 4.24 8.38 6.9 9.54.72.31 1.08.47 2.1.47s1.38-.16 2.1-.47c2.66-1.16 6.9-3.9 6.9-9.54v-1.57c0-3.2 0-4.8-.38-5.34-.38-.53-1.88-1.05-4.89-2.08l-.57-.2C13.6 2.27 12.81 2 12 2s-1.6.27-3.16.8l-.57.2c-3.01 1.03-4.51 1.55-4.89 2.08Z"/><path d="M15.06 10.5a.75.75 0 1 0-1.12-1l-3.01 3.37-.87-.97a.75.75 0 1 0-1.12 1l1.43 1.6a.75.75 0 0 0 1.12 0l3.57-4Z"/></g></svg>`;

const Svg = ({ svg }: { svg: string }) => (
  <span className="flex shrink-0" aria-hidden dangerouslySetInnerHTML={{ __html: svg }} />
);

export function usePilot() {
  return useQuery({ queryKey: ['p', 'pilot'], queryFn: () => api<PsyPilotState>('/p/pilot') });
}

function Checks({ items }: { items: string[] }) {
  return (
    <Card>
      <CardContent>
        <ul className="flex flex-col gap-2.5 text-base">
          {items.map((t) => (
            <li key={t} className="flex items-start gap-2.5">
              <Svg svg={CHECK} />
              {t}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="text-sm tracking-[0.2em] text-muted-foreground uppercase">{children}</p>;
}

export function PilotWelcome() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const pilot = usePilot();
  const welcomed = useMutation({
    mutationFn: () => api('/p/pilot/welcomed', { method: 'POST' }),
    onSettled: async () => {
      await qc.invalidateQueries({ queryKey: ['p', 'pilot'] });
      navigate('/p/start', { replace: true });
    },
  });
  if (pilot.isPending) return <Loading />;
  const limit = pilot.data?.clientLimit ?? 10;
  return (
    <Screen>
      <Character mood="JOYFUL" waving size={240} />
      <p className="mt-2 text-[36px] leading-none font-bold">Добро пожаловать в пилот</p>
      <Checks
        items={[
          'Все функции кабинета без оплаты на время пилота.',
          `До ${limit} ${plural(limit, 'клиента', 'клиентов', 'клиентов')}.`,
          'Раз в две недели - короткий созвон с командой: что улучшить.',
        ]}
      />
      <Actions>
        <Button size="block" disabled={welcomed.isPending} onClick={() => welcomed.mutate()}>
          С чего начать
        </Button>
      </Actions>
    </Screen>
  );
}

export function PsyStart() {
  return (
    <Screen>
      <Eyebrow>кабинет / с чего начать</Eyebrow>
      <h1 className="mt-2 text-[44px] leading-none font-bold tracking-tight">С чего начать</h1>
      <p className="text-lg">Три шага, чтобы первый клиент начал заботиться о Пушке уже сегодня.</p>
      <Card>
        <CardContent>
          <ol className="flex flex-col gap-3 text-lg">
            {[
              'Выберите клиента, которому сейчас подходят домашние задания.',
              'Создайте приглашение и отправьте ссылку в ваш обычный чат.',
              'После согласия клиента назначьте одну-две практики на неделю.',
            ].map((t, i) => (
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
        </CardContent>
      </Card>
      <Card>
        <CardContent className="flex items-start gap-3 text-base">
          <span className="text-primary">
            <Svg svg={SHIELD} />
          </span>
          Вы видите только то, на что клиент дал согласие: сводку и заметки, которыми он поделился
          сам.
        </CardContent>
      </Card>
      <Actions>
        <Button asChild size="block">
          <Link to="/p/invite">Пригласить первого клиента</Link>
        </Button>
        <Button asChild size="block" variant="ghost" className="text-muted-foreground">
          <Link to="/p/clients">Позже</Link>
        </Button>
      </Actions>
    </Screen>
  );
}

const inDays = (n: number) =>
  n === 0 ? 'сегодня' : `через ${n} ${plural(n, 'день', 'дня', 'дней')}`;

export function PilotEnding() {
  const pilot = usePilot();
  if (pilot.isPending) return <Loading />;
  const n = pilot.data?.endsInDays;
  return (
    <Screen>
      <Eyebrow>кабинет / пилот</Eyebrow>
      <h1 className="mt-2 text-[44px] leading-none font-bold tracking-tight">
        {n === null || n === undefined
          ? 'Пилот скоро закончится'
          : `Пилот заканчивается ${inDays(n)}`}
      </h1>
      <p className="text-lg">Спасибо, что были с нами. Вот что будет дальше - без сюрпризов.</p>
      <Eyebrow>что сохраняется</Eyebrow>
      <Checks
        items={[
          'Все ваши клиенты остаются с вами при любом решении.',
          'Сводки, история и назначенные практики никуда не денутся.',
          'Клиентам по-прежнему бесплатно.',
        ]}
      />
      <Eyebrow>если ничего не выбирать</Eyebrow>
      {/* Тарифы ещё не решены — не обещаем цен и лимитов, которых нет */}
      <Card>
        <CardContent>
          <Hint className="text-base">
            Кабинет продолжит работать, как сейчас. Об условиях после пилота напишем заранее в боте
            - без вашего согласия ничего не спишем и не отключим.
          </Hint>
        </CardContent>
      </Card>
      <Actions>
        <Button asChild size="block">
          <Link to="/p/clients">Понятно</Link>
        </Button>
      </Actions>
    </Screen>
  );
}

/** Карточка «Пилот заканчивается» в списке клиентов — за неделю до конца. */
export function PilotEndingCard({ days }: { days: number }) {
  return (
    <Link
      to="/p/pilot-ending"
      className="flex items-center justify-between gap-3 rounded-[32px] border-[1.5px] border-primary/20 bg-card p-4 shadow-card"
    >
      <span className="text-lg leading-snug font-medium">Пилот заканчивается {inDays(days)}</span>
      <span className="text-muted-foreground">Что дальше</span>
    </Link>
  );
}

/** Ф7: пригласить больше нельзя — текущие клиенты остаются как есть. */
export function PilotLimitNote({ limit }: { limit: number | null }) {
  const n = limit ?? 10;
  return (
    <Card>
      <CardContent className="flex flex-col gap-2.5">
        <Character mood="JOYFUL" size={110} />
        <p className="text-[28px] leading-[1.05] font-bold">Это уже {n + 1}-й клиент</p>
        <p className="text-base">
          В пилоте в кабинете может быть до {n} {plural(n, 'клиента', 'клиентов', 'клиентов')},
          включая ещё не принятые приглашения. Текущие клиенты остаются с вами как есть.
        </p>
        <div>
          <Badge>
            {n} из {n}
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}
