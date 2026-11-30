// Шаг 17 (Ф4): карточка «Клиент, который позвал вас» — первой в списке клиентов психолога.
// Только сам факт, без имени и данных: пока клиент не примет приглашение, психолог не видит ничего.
import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { PsyReferral } from '@psydog/shared';
import { ErrorNote, Hint } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { api, ApiError } from '@/lib/api';

const HEART_HAND = `<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><path d="M7 4.83C7 6.38 8.73 8.01 10.15 9.09c.8.6 1.2.91 1.85.91s1.05-.3 1.85-.91C15.27 8.01 17 6.38 17 4.83c0-2.79-2.75-3.83-5-1.68C9.75 1 7 2.04 7 4.83Z"/><path opacity=".5" d="M6.26 21.39H6c-.94 0-1.41 0-1.7-.3-.3-.29-.3-.76-.3-1.7v-1.11c0-.52 0-.78.13-1.01.13-.23.34-.35.74-.58 2.64-1.54 6.4-2.4 8.9-.91.17.1.32.22.45.37.56.63.52 1.57-.13 2.13-.13.12-.28.21-.42.24.12-.01.23-.03.34-.05.91-.15 1.68-.63 2.38-1.16l1.8-1.37c.64-.48 1.59-.48 2.22 0 .58.43.75 1.15.39 1.73-.42.68-1.02 1.55-1.59 2.08-.57.53-1.43 1-2.12 1.34-.77.37-1.62.59-2.49.73-1.76.28-3.59.24-5.33-.12-.98-.2-2-.31-3.02-.31Z"/></g></svg>`;

function Referral({ code }: { code: string }) {
  const [sent, setSent] = useState(false);
  const invite = useMutation({
    mutationFn: () => api(`/p/referrals/${code}/invite`, { method: 'POST' }),
    // Список не перезапрашиваем сразу: пусть психолог увидит подтверждение. При следующем заходе
    // карточки уже не будет — клиент появится в списке, когда примет приглашение.
    onSuccess: () => setSent(true),
  });
  return (
    <div className="flex flex-col gap-2.5 rounded-[32px] border-[1.5px] border-dashed border-primary/35 bg-linear-135 from-white to-muted p-4">
      <div className="flex items-center gap-2.5">
        <span className="flex text-primary" dangerouslySetInnerHTML={{ __html: HEART_HAND }} />
        <span className="text-2xl leading-tight font-bold">Клиент, который позвал вас</span>
      </div>
      {sent ? (
        <p className="text-base">
          Приглашение ушло ему в бот. Как только он его примет, он появится в списке.
        </p>
      ) : (
        <>
          <Hint className="text-base">
            Приглашение уйдёт прямо ему в бот. Пока он не примет его и не даст согласия, вы ничего
            не видите.
          </Hint>
          <Button size="block" disabled={invite.isPending} onClick={() => invite.mutate()}>
            Пригласить
          </Button>
          {invite.error instanceof ApiError && invite.error.status === 409 ? (
            <Hint className="text-base">
              В кабинете уже предел клиентов для пилота. Текущие клиенты остаются с вами как есть.
            </Hint>
          ) : (
            invite.isError && <ErrorNote />
          )}
        </>
      )}
    </div>
  );
}

export function ReferralCards() {
  const referrals = useQuery({
    queryKey: ['p', 'referrals'],
    queryFn: () => api<PsyReferral[]>('/p/referrals'),
  });
  return referrals.data?.map((r) => <Referral key={r.code} code={r.code} />) ?? null;
}
