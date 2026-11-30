import { Link, Navigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ChevronRight, UserPlus } from 'lucide-react';
import type { PsyClientListItem, PsyReferral } from '@psydog/shared';
import { Actions, ErrorNote, Hint, Loading, Screen } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Card, CardAction, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { api } from '@/lib/api';
import { formatDate } from '@/lib/format';
import { useMe } from '@/lib/me';
import { ReferralCards } from '@/components/ReferralCard';
import { PilotEndingCard, usePilot } from './Pilot';

export function PsyClients() {
  const me = useMe();
  const clients = useQuery({
    queryKey: ['p', 'clients'],
    queryFn: () => api<PsyClientListItem[]>('/p/clients'),
  });

  // Тот же запрос, что у карточек «Клиент, который позвал вас» — из кэша
  const referrals = useQuery({
    queryKey: ['p', 'referrals'],
    queryFn: () => api<PsyReferral[]>('/p/referrals'),
  });

  const pilot = usePilot();

  if (clients.isPending || pilot.isPending) return <Loading />;
  // Ф7: принятых в пилот один раз встречаем экраном «Добро пожаловать в пилот»
  if (pilot.data?.inPilot && !pilot.data.welcomed) return <Navigate to="/p/pilot" replace />;

  return (
    <Screen title="Мои клиенты" tabs="psy">
      {me.data?.psychologist && <Hint>{me.data.psychologist.displayName}</Hint>}
      {!clients.data && <ErrorNote />}
      {pilot.data?.endsInDays != null && <PilotEndingCard days={pilot.data.endsInDays} />}
      <ReferralCards />
      {clients.data?.length === 0 && !referrals.data?.length && (
        <Hint>Пока никого. Создай ссылку-приглашение и отправь её клиенту.</Hint>
      )}
      <ul className="flex flex-col gap-2">
        {clients.data?.map((c) => (
          <li key={c.id}>
            <Link to={`/p/clients/${c.id}`}>
              <Card size="sm">
                <CardHeader>
                  <CardTitle className="text-base">{c.alias}</CardTitle>
                  <CardDescription>
                    {c.lastActivityAt
                      ? `Последняя отметка: ${formatDate(c.lastActivityAt)}`
                      : 'Пока без отметок'}
                  </CardDescription>
                  <CardAction className="self-center text-muted-foreground">
                    <ChevronRight />
                  </CardAction>
                </CardHeader>
              </Card>
            </Link>
          </li>
        ))}
      </ul>
      <Actions>
        <Button asChild size="block">
          <Link to="/p/invite">
            <UserPlus />
            Пригласить клиента
          </Link>
        </Button>
      </Actions>
    </Screen>
  );
}
