// Шаг 50: нажатие на шкалу потребности на главном — список практик для неё.
// Обратная связь: «Где остальные практики, я не нашла».
import { Link, Navigate, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { NEED_IDS, NEEDS, type Need, type PracticeDto } from '@psydog/shared';
import { Actions, ErrorNote, Screen } from '@/components/layout';
import { Skeleton } from '@/components/ui/skeleton';
import { ScaleBar } from '@/components/NeedScales';
import { PracticeLinks } from '@/components/PracticeLinks';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/lib/api';
import { useClientHome } from '@/lib/client';

export function NeedPractices() {
  const { need = '' } = useParams();
  const valid = (NEED_IDS as readonly string[]).includes(need);
  const home = useClientHome();
  const list = useQuery({
    queryKey: ['practices', need, false],
    queryFn: () => api<PracticeDto[]>(`/practices?need=${need}`),
    enabled: valid,
  });
  if (!valid) return <Navigate to="/home" replace />;
  const n = need as Need;

  return (
    <Screen title={NEEDS[n].title}>
      {/* Короткую фразу «Пушку хочется…» убрали по правке на канвасе — описание ниже её покрывает */}
      {/* Шаг 52: что это за потребность, как бывает, когда её мало, и как о ней заботиться */}
      <Card>
        <CardContent className="flex flex-col gap-3 text-base leading-relaxed">
          {NEEDS[n].details.map((t) => (
            <p key={t}>{t}</p>
          ))}
        </CardContent>
      </Card>
      {home.data && (
        <Card>
          <CardContent>
            <ScaleBar need={n} value={home.data.scales[n]} />
          </CardContent>
        </Card>
      )}
      <p className="mt-2 text-lg font-medium">Практики</p>
      {list.isPending ? (
        <Skeleton className="h-40 w-full" />
      ) : list.data ? (
        <PracticeLinks practices={list.data} />
      ) : (
        <ErrorNote />
      )}
      <Actions>
        <Button asChild variant="ghost" size="block" className="text-muted-foreground">
          <Link to="/home">Вернуться к Пушку</Link>
        </Button>
      </Actions>
    </Screen>
  );
}
