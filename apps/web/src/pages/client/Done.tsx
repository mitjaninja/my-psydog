import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { NEEDS, type CompletionResponse, type PracticeDto } from '@psydog/shared';
import { PracticeLinks } from '@/components/PracticeLinks';
import { api } from '@/lib/api';
import { Character } from '@/components/Character';
import { ScaleBar } from '@/components/NeedScales';
import { Actions, Screen } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { randomDonePhrase } from '@/config/phrases';
import { MoodShareButton } from '@/components/MoodShareButton';
import { useClientHome } from '@/lib/client';

export function Done() {
  const state = useLocation().state as (CompletionResponse & { practiceId?: string }) | null;
  const phrase = useMemo(randomDonePhrase, []);
  const [value, setValue] = useState(state?.scaleBefore ?? 0);
  const home = useClientHome();
  // Шаг 50: сразу предлагаем, что можно сделать дальше — другие практики той же потребности
  const next = useQuery({
    queryKey: ['practices', state?.need ?? null, false],
    queryFn: () => api<PracticeDto[]>(`/practices?need=${state!.need}`),
    enabled: Boolean(state),
  });
  const others = (next.data ?? []).filter((p) => p.id !== state?.practiceId).slice(0, 3);

  // Шкала плавно растёт: сначала «до», через мгновение — «после»
  useEffect(() => {
    if (!state) return;
    const t = window.setTimeout(() => setValue(state.scaleAfter), 300);
    return () => window.clearTimeout(t);
  }, [state]);

  if (!state) return <Navigate to="/home" replace />;

  return (
    <Screen>
      <Character mood="JOYFUL" size={200} />
      <p className="text-center text-xl font-medium">{phrase}</p>
      <Card>
        <CardContent>
          <ScaleBar need={state.need} value={value} />
        </CardContent>
      </Card>
      {others.length > 0 && (
        <>
          <p className="mt-2 text-lg font-medium">Хочешь ещё?</p>
          <PracticeLinks practices={others} />
          <Button asChild variant="link" className="self-center">
            <Link to={`/needs/${state.need}`}>Все практики: {NEEDS[state.need].short}</Link>
          </Button>
        </>
      )}
      <Actions>
        {home.data && <MoodShareButton mood={home.data.mood} />}
        <Button asChild size="block">
          <Link to="/home">К Пушку</Link>
        </Button>
      </Actions>
    </Screen>
  );
}
