// Шаг 17 (Ф4): психолог открыл ссылку, которую переслал клиент. Канвас «Психолог · вас позвал клиент».
import { useNavigate } from 'react-router-dom';
import { Character } from '@/components/Character';
import { Actions, Hint, Screen } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

const CHECK = `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="#f2a7b3"/><path fill="#fff" d="M16.03 8.97a.75.75 0 0 1 0 1.06l-5 5a.75.75 0 0 1-1.06 0l-2-2a.75.75 0 1 1 1.06-1.06l1.47 1.47 4.47-4.47a.75.75 0 0 1 1.06 0Z"/></svg>`;

const POINTS = [
  'Бережная сводка: настроение, потребности и практики клиента за неделю.',
  'Назначение практик между сессиями в пару касаний.',
];

export function PsyFromClient() {
  const navigate = useNavigate();
  return (
    <Screen>
      <p className="text-sm tracking-[0.2em] text-muted-foreground uppercase">
        Пушок / для психологов
      </p>
      <Character mood="JOYFUL" waving size={160} className="mt-2" />
      <h1 className="mt-2 text-[38px] leading-none font-bold tracking-tight">
        Ваш клиент хочет делать практики с Пушком
      </h1>
      <Card>
        <CardContent>
          <ul className="flex flex-col gap-2.5 text-base">
            {POINTS.map((p) => (
              <li key={p} className="flex items-start gap-2.5">
                <span className="flex shrink-0" dangerouslySetInnerHTML={{ __html: CHECK }} />
                {p}
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>
      <Hint className="text-base">
        Имя клиента мы не показываем. Вы узнаете его из сообщения, которое он написал сам.
      </Hint>
      <Actions>
        <Button
          size="block"
          onClick={() => navigate('/welcome', { state: { psychologist: true } })}
        >
          Создать кабинет
        </Button>
      </Actions>
    </Screen>
  );
}
