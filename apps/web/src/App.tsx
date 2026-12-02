import { Navigate, Route, Routes } from 'react-router-dom';
import { Gate } from './pages/Gate';
import { Welcome } from './pages/Welcome';
import { AcceptInvite } from './pages/AcceptInvite';
import { Onboarding } from './pages/client/Onboarding';
import { ClientHome } from './pages/client/Home';
import { Checkin } from './pages/client/Checkin';
import { Practice } from './pages/client/Practice';
import { NeedPractices } from './pages/client/NeedPractices';
import { Done } from './pages/client/Done';
import { History } from './pages/client/History';
import { Settings } from './pages/client/Settings';
import { Crisis } from './pages/client/Crisis';
import { Survey, SurveyGuilt, SurveyQuote } from './pages/client/Survey';
import { MoodShare } from './pages/client/MoodShare';
import { PsyClients } from './pages/psychologist/Clients';
import { PsyInvite } from './pages/psychologist/Invite';
import { PsyClientSummary } from './pages/psychologist/ClientSummary';
import { PsyAssign } from './pages/psychologist/Assign';
import { CharacterDemo } from './pages/dev/CharacterDemo';
import { GuestDone, GuestHello, GuestNext, GuestPractice } from './pages/guest/Guest';
import { ShowPsy, ShowPsySent } from './pages/guest/ShowPsy';
import { HowToChoose, NoPsy } from './pages/guest/NoPsy';
import { StartSolo } from './pages/guest/StartSolo';
import { PsyFromClient } from './pages/psychologist/FromClient';
import { PsyStart } from './pages/psychologist/PsyStart';

import { OutsideTelegram } from './pages/OutsideTelegram';
import { isInsideTelegram } from './lib/telegram';
import { TelegramBackButton } from './components/TelegramBackButton';

export function App() {
  // Вне Telegram — экран «Пушок живёт в Telegram» и телефоны помощи. В dev — как раньше
  // (вход через ?devTgId=), а экран можно посмотреть с ?outside=1.
  const outside = import.meta.env.DEV
    ? new URLSearchParams(location.search).has('outside')
    : !isInsideTelegram();
  if (outside) {
    return (
      <Routes>
        <Route path="/crisis" element={<Crisis />} />
        <Route path="*" element={<OutsideTelegram />} />
      </Routes>
    );
  }
  return (
    <>
      <TelegramBackButton />
      <Routes>
        <Route path="/" element={<Gate />} />
        <Route path="/welcome" element={<Welcome />} />
        <Route path="/invite/:code" element={<AcceptInvite />} />
        <Route path="/onboarding" element={<Onboarding />} />
        <Route path="/home" element={<ClientHome />} />
        <Route path="/checkin" element={<Checkin />} />
        <Route path="/practice/:id" element={<Practice />} />
        <Route path="/needs/:need" element={<NeedPractices />} />
        <Route path="/done" element={<Done />} />
        <Route path="/history" element={<History />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/crisis" element={<Crisis />} />
        <Route path="/mood-share" element={<MoodShare />} />
        <Route path="/survey/:wave" element={<Survey />} />
        <Route path="/survey/:wave/guilt" element={<SurveyGuilt />} />
        <Route path="/survey/:wave/quote" element={<SurveyQuote />} />
        <Route path="/guest" element={<GuestHello />} />
        <Route path="/guest/practice" element={<GuestPractice />} />
        <Route path="/guest/done" element={<GuestDone />} />
        <Route path="/guest/next" element={<GuestNext />} />
        <Route path="/show-psy" element={<ShowPsy />} />
        <Route path="/show-psy/sent" element={<ShowPsySent />} />
        <Route path="/from-client" element={<PsyFromClient />} />
        <Route path="/no-psy" element={<NoPsy />} />
        <Route path="/start-solo" element={<StartSolo />} />
        <Route path="/how-to-choose" element={<HowToChoose />} />
        <Route path="/p/clients" element={<PsyClients />} />
        <Route path="/p/invite" element={<PsyInvite />} />
        <Route path="/p/start" element={<PsyStart />} />
        <Route path="/p/clients/:id" element={<PsyClientSummary />} />
        <Route path="/p/clients/:id/assign" element={<PsyAssign />} />
        {import.meta.env.DEV && <Route path="/dev/character" element={<CharacterDemo />} />}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
