import { Navigate } from 'react-router-dom';
import { ErrorNote, Loading, Screen } from '@/components/layout';
import { CLIENT_REF_PREFIX, GIFT_START, NO_PSY_START, PSY_START, SOLO_START } from '@psydog/shared';
import { inviteCodeFrom, startParamFrom, useMe } from '@/lib/me';

/** Точка входа: решает, куда вести пользователя по роли и приглашению. */
export function Gate() {
  const me = useMe();
  if (me.isPending) return <Loading />;
  if (!me.data)
    return (
      <Screen>
        <ErrorNote />
      </Screen>
    );

  const { role, client } = me.data;
  // Приглашение психолога ведёт на свой экран при любой роли: клиент без психолога подключает
  // психолога (шаг 25), а психологу и клиенту с психологом экран объясняет, почему не сработало (шаг 46)
  const invite = inviteCodeFrom(me.data);
  if (invite) return <Navigate to={`/invite/${invite}`} replace />;
  if (role === 'PSYCHOLOGIST') return <Navigate to="/p/clients" replace />;
  if (role === 'CLIENT') {
    return <Navigate to={client?.onboardedAt ? '/home' : '/onboarding'} replace />;
  }
  // «Открыть практику» из бота — подарочная практика без регистрации (Ф3)
  const param = startParamFrom(me.data);
  if (param === GIFT_START) return <Navigate to="/guest" replace />;
  // «Что можно сделать» из ветки «Пока нет» в боте (Ф5)
  if (param === NO_PSY_START) return <Navigate to="/no-psy" replace />;
  // «Познакомиться с Пушком» — начать без психолога (шаг 25)
  if (param === SOLO_START) return <Navigate to="/start-solo" replace />;
  // «Открыть кабинет» из бота и рассылки дня запуска: сразу к созданию кабинета
  if (param === PSY_START) return <Navigate to="/welcome" replace state={{ psychologist: true }} />;
  // Психолог открыл ссылку, которую переслал клиент (Ф4)
  if (param?.startsWith(CLIENT_REF_PREFIX)) return <Navigate to="/from-client" replace />;
  return <Navigate to="/welcome" replace />;
}
