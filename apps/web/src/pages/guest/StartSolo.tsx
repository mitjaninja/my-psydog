// Шаг 25: Пушок может жить у человека и без психолога. Психолога можно подключить позже —
// он увидит сводку только после отдельного согласия.
import { Navigate, useNavigate } from 'react-router-dom';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Character } from '@/components/Character';
import { CrisisButton } from '@/components/CrisisButton';
import { Actions, ErrorNote, Hint, Loading, Screen } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/lib/api';
import { useMe } from '@/lib/me';

const CHECK = `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#f2a7b3"/><path fill="#fff" d="M16.03 8.97a.75.75 0 0 1 0 1.06l-5 5a.75.75 0 0 1-1.06 0l-2-2a.75.75 0 1 1 1.06-1.06l1.47 1.47 4.47-4.47a.75.75 0 0 1 1.06 0Z"/></svg>`;

const POINTS = [
  'Короткие практики на пару минут - без оценок, очков и упрёков.',
  'Психолога можно подключить позже: он увидит сводку только с твоего согласия.',
  'Пушок не заменяет терапию и экстренную помощь.',
];

export function StartSolo() {
  const me = useMe();
  const navigate = useNavigate();
  const qc = useQueryClient();
  const start = useMutation({
    mutationFn: () => api('/client/start-solo', { method: 'POST' }),
    onSuccess: async () => {
      await qc.invalidateQueries({ queryKey: ['me'] });
      navigate('/onboarding', { replace: true });
    },
  });

  if (me.isPending) return <Loading />;
  // Уже клиент или психолог — сюда не нужно
  if (me.data?.role) return <Navigate to="/" replace />;

  return (
    <Screen>
      <Character mood="JOYFUL" waving size={220} />
      <h1 className="mt-2 text-[38px] leading-none font-bold tracking-tight">
        Пушок будет жить у тебя
      </h1>
      <Card>
        <CardContent>
          <ul className="flex flex-col gap-2.5 text-base">
            {POINTS.map((p) => (
              <li key={p} className="flex items-start gap-2.5">
                <span
                  className="flex shrink-0"
                  aria-hidden
                  dangerouslySetInnerHTML={{ __html: CHECK }}
                />
                {p}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
      <Hint className="text-base">Бесплатно. Дальше расскажем, как всё устроено.</Hint>
      <Actions>
        <Button size="block" disabled={start.isPending} onClick={() => start.mutate()}>
          Познакомиться
        </Button>
        {start.isError && <ErrorNote />}
        <CrisisButton guest />
      </Actions>
    </Screen>
  );
}
