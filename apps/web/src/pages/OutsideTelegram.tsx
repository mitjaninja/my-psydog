// Вне Telegram (обычный браузер, ссылка, открытая как сайт) приложение не знает, кто ты,
// и сервер его не пускает. Вместо «Что-то пошло не так» — понятный экран и кнопка в Telegram.
import { Link } from 'react-router-dom';
import { Character } from '@/components/Character';
import { Actions, Hint, Screen } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { BOT_USERNAME, telegramAppLink } from '@/lib/bot';

export function OutsideTelegram() {
  const link = telegramAppLink(new URLSearchParams(location.search).get('startapp'));
  return (
    <Screen>
      <Character mood="JOYFUL" waving size={220} className="mt-4" />
      <h1 className="mt-2 text-[38px] leading-none font-bold tracking-tight">
        Пушок живёт в Telegram
      </h1>
      <p className="text-lg">
        Открой его в Telegram - там он узнает тебя и сохранит твои отметки и практики.
      </p>
      <Hint className="text-base">Бот: @{BOT_USERNAME}</Hint>
      <Actions>
        <Button asChild size="block">
          <a href={link}>Открыть в Telegram</a>
        </Button>
        {/* Человек может прийти в любом состоянии: телефоны помощи — и без Telegram */}
        <Button asChild size="block" variant="outline">
          <Link to="/crisis">Мне очень плохо</Link>
        </Button>
      </Actions>
    </Screen>
  );
}
