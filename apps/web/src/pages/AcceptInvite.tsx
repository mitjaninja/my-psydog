import { useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { AcceptInviteResponse, InvitePreview } from '@psydog/shared';
import { Actions, ErrorNote, Hint, Loading, Screen } from '@/components/layout';
import { Character } from '@/components/Character';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { api } from '@/lib/api';
import { useMe } from '@/lib/me';
import { CheckboxRow } from '@/components/CheckboxRow';

export function AcceptInvite() {
  const { code = '' } = useParams();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const preview = useQuery({
    queryKey: ['invite', code],
    queryFn: () => api<InvitePreview>(`/invites/${code}`),
    retry: false,
  });

  // Шаг 25: клиент без психолога подключает психолога — отдельное согласие на сводку
  const me = useMe();
  const solo = me.data?.role === 'CLIENT';
  const [share, setShare] = useState(false);
  const accept = useMutation({
    mutationFn: () =>
      api<AcceptInviteResponse>(`/invites/${code}/accept`, {
        method: 'POST',
        ...(solo ? { body: JSON.stringify({ shareWithPsychologist: true }) } : {}),
      }),
    onSuccess: async () => {
      await qc.invalidateQueries();
      const onboarded = Boolean(me.data?.client?.onboardedAt);
      navigate(onboarded ? '/home' : '/onboarding', { replace: true });
    },
  });

  if (preview.isPending) return <Loading />;

  if (!preview.data || preview.data.status !== 'active') {
    return (
      <Screen title="Эта ссылка уже не работает">
        <Card className="text-base">
          <CardContent>
            Похоже, ею уже воспользовались или прошло слишком много времени. Попроси у своего
            психолога новую ссылку - Пушок подождёт.
          </CardContent>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen title={solo ? 'Подключить психолога' : 'Познакомься с Пушком'}>
      <Character mood="JOYFUL" size={150} />
      <Card className="text-base">
        <CardContent>
          {solo ? (
            // Шаг 45: человек уже живёт с Пушком без психолога — подключение, а не знакомство
            <>
              <b>{preview.data.psychologistName}</b> приглашает тебя делать практики вместе. Пушок
              остаётся тем же - вся твоя история сохранится.
            </>
          ) : (
            <>
              <b>{preview.data.psychologistName}</b> приглашает тебя делать небольшие практики между
              встречами.
            </>
          )}
        </CardContent>
      </Card>
      {solo ? (
        <CheckboxRow
          checked={share}
          onChange={setShare}
          note="Психолог увидит сводку по практикам и настроению, в том числе за последние недели. Заметки - только те, что ты сам(а) отметишь."
        >
          Я согласен(на), чтобы психолог видел(а) сводку по практикам
        </CheckboxRow>
      ) : (
        <Hint>Дальше расскажем, как всё устроено, и спросим согласие на обработку данных.</Hint>
      )}
      <Actions>
        <Button
          size="block"
          disabled={accept.isPending || (solo && !share)}
          onClick={() => accept.mutate()}
        >
          {solo ? 'Подключить психолога' : 'Принять приглашение'}
        </Button>
        {accept.isError && <ErrorNote />}
      </Actions>
    </Screen>
  );
}
