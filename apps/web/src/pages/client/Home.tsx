import { Link, useNavigate } from 'react-router-dom';
import { CHARACTER_NAME } from '@psydog/shared';
import { ChevronRight } from 'lucide-react';
import { Character } from '@/components/Character';
import { CrisisButton } from '@/components/CrisisButton';
import { NeedScales } from '@/components/NeedScales';
import { SurveyCard } from '@/components/SurveyCard';
import { ErrorNote, Hint, Loading, Screen } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useClientHome } from '@/lib/client';
import { formatDayMonth, plural } from '@/lib/format';

// Сердце Solar Bold Duotone, как на канвасе
function HeartIcon() {
  return (
    <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
      <path
        fillRule="evenodd"
        opacity=".5"
        d="M8.10627 18.2468C5.29819 16.0833 2 13.5422 2 9.1371C2 4.27416 7.50016 0.825464 12 5.50063V20.5C11 20.5 10 19.7294 8.96173 18.9109C8.68471 18.6925 8.39814 18.4717 8.10627 18.2468Z"
      />
      <path d="M15.0383 18.9109C17.9806 16.5914 22 14 22 9.1371C22 4.27416 16.4998 0.825464 12 5.50063V20.5C13 20.5 14 19.7294 15.0383 18.9109Z" />
    </svg>
  );
}

export function ClientHome() {
  const home = useClientHome();
  const navigate = useNavigate();

  if (home.isPending) return <Loading />;
  if (!home.data)
    return (
      <Screen>
        <ErrorNote />
        <CrisisButton />
      </Screen>
    );
  const {
    mood,
    checkedInToday,
    practicedToday,
    togetherSince,
    daysTogether,
    scales,
    assignments,
    survey,
  } = home.data;

  return (
    <Screen tabs="client">
      <h1 className="mt-2 text-[48px] leading-none font-bold tracking-tight">{CHARACTER_NAME}</h1>
      <div className="relative">
        <Character mood={mood} size={190} className="mx-0" />
        {/* Без практики сегодня — мягкое приглашение, без упрёка */}
        <p className="absolute top-4 right-0 max-w-[160px] rounded-3xl rounded-bl-md bg-white px-4 py-3 text-base leading-snug shadow-card">
          {practicedToday ? 'Рад тебя видеть!' : 'Привет! Побудешь со мной сегодня?'}
        </p>
      </div>
      {/* Дни вместе считаются с знакомства и не сбрасываются: это не стрик */}
      <div className="flex items-center gap-4 rounded-[32px] bg-linear-135 from-white to-muted px-5 py-4 shadow-card">
        <span className="flex size-14 shrink-0 items-center justify-center rounded-full bg-pushok-pink/30 text-pushok-pink">
          <HeartIcon />
        </span>
        <div className="flex min-w-0 flex-col gap-1">
          <p className="text-[32px] leading-none font-bold">
            {daysTogether} {plural(daysTogether, 'день', 'дня', 'дней')} вместе
          </p>
          <p className="text-muted-foreground">
            Ты и {CHARACTER_NAME} вместе с {formatDayMonth(togetherSince)}
          </p>
        </div>
      </div>
      {/* Опрос пилота на 14-й и 28-й день (Ф10) */}
      {survey && <SurveyCard wave={survey.wave} />}
      <Button size="block" onClick={() => navigate('/checkin')}>
        {checkedInToday ? `Как ${CHARACTER_NAME} сейчас?` : `Как ${CHARACTER_NAME} сегодня?`}
      </Button>

      <Card>
        <CardContent className="flex flex-col gap-3">
          {/* Шаг 50: нажми на шкалу — практики для этой потребности */}
          <div className="flex flex-col gap-1">
            <h2 className="text-[28px] leading-none font-bold">Что нужно Пушку</h2>
            <p className="text-sm text-muted-foreground">
              Нажми на потребность, чтобы выбрать практику
            </p>
          </div>
          <NeedScales scales={scales} linked />
        </CardContent>
      </Card>

      {assignments.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>От психолога</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-1 px-2">
            {assignments.map((a) => (
              <Button
                key={a.id}
                asChild
                variant="ghost"
                className="h-auto justify-between px-2 py-2 text-base font-normal"
              >
                <Link to={`/practice/${a.practice.id}`}>
                  <span className="truncate">{a.practice.title}</span>
                  <span className="flex shrink-0 items-center gap-1 text-sm text-muted-foreground">
                    {a.practice.durationMin} мин
                    <ChevronRight />
                  </span>
                </Link>
              </Button>
            ))}
          </CardContent>
        </Card>
      )}

      <Hint>Это приложение не заменяет терапию и экстренную помощь.</Hint>
      <CrisisButton />
      {/* Шаг 53: подпись к кнопке — из обратной связи: «Мне очень плохо» без неё неоднозначна */}
      <Hint className="-mt-2 text-center">
        Если тебе плохо, не нужно ждать - обратись за помощью. По кнопке - телефоны, где ответят
        сразу.
      </Hint>
    </Screen>
  );
}
