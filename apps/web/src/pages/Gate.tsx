import { Navigate } from 'react-router-dom';
import { ErrorNote, Loading, Screen } from '@/components/layout';
import { CLIENT_REF_PREFIX, GIFT_START, NO_PSY_START, PILOT_START } from '@psydog/shared';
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
  if (role === 'PSYCHOLOGIST') return <Navigate to="/p/clients" replace />;
  if (role === 'CLIENT') {
    return <Navigate to={client?.onboardedAt ? '/home' : '/onboarding'} replace />;
  }
  // «Открыть практику» из бота — подарочная практика без регистрации (Ф3)
  const param = startParamFrom(me.data);
  if (param === GIFT_START) return <Navigate to="/guest" replace />;
  // «Что можно сделать» из ветки «Пока нет» в боте (Ф5)
  if (param === NO_PSY_START) return <Navigate to="/no-psy" replace />;
  // «Открыть кабинет» из рассылки дня запуска (Ф6, Ф7): сразу к созданию кабинета
  if (param === PILOT_START)
    return <Navigate to="/welcome" replace state={{ psychologist: true }} />;
  // Психолог открыл ссылку, которую переслал клиент (Ф4)
  if (param?.startsWith(CLIENT_REF_PREFIX)) return <Navigate to="/from-client" replace />;
  const code = inviteCodeFrom(me.data);
  return <Navigate to={code ? `/invite/${code}` : '/welcome'} replace />;
}
