// «С чего начать» — один раз после создания кабинета (шаг 24: пилота нет, кабинет бесплатный).
import { Link } from 'react-router-dom';
import { Actions, Screen } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

const SHIELD = `<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><path opacity=".5" d="M3.38 5.08C3 5.62 3 7.22 3 10.42v1.57c0 5.64 4.24 8.38 6.9 9.54.72.31 1.08.47 2.1.47s1.38-.16 2.1-.47c2.66-1.16 6.9-3.9 6.9-9.54v-1.57c0-3.2 0-4.8-.38-5.34-.38-.53-1.88-1.05-4.89-2.08l-.57-.2C13.6 2.27 12.81 2 12 2s-1.6.27-3.16.8l-.57.2c-3.01 1.03-4.51 1.55-4.89 2.08Z"/><path d="M15.06 10.5a.75.75 0 1 0-1.12-1l-3.01 3.37-.87-.97a.75.75 0 1 0-1.12 1l1.43 1.6a.75.75 0 0 0 1.12 0l3.57-4Z"/></g></svg>`;

const Svg = ({ svg }: { svg: string }) => (
  <span className="flex shrink-0" aria-hidden dangerouslySetInnerHTML={{ __html: svg }} />
);

function Eyebrow({ children }: { children: React.ReactNode }) {
  return <p className="text-sm tracking-[0.2em] text-muted-foreground uppercase">{children}</p>;
}

export function PsyStart() {
  return (
    <Screen>
      <Eyebrow>кабинет / с чего начать</Eyebrow>
      <h1 className="mt-2 text-[44px] leading-none font-bold tracking-tight">С чего начать</h1>
      <p className="text-lg">Три шага, чтобы первый клиент начал заботиться о Пушке уже сегодня.</p>
      <Card>
        <CardContent>
          <ol className="flex flex-col gap-3 text-lg">
            {[
              'Выберите клиента, которому сейчас подходят домашние задания.',
              'Создайте приглашение и отправьте ссылку в ваш обычный чат.',
              'После согласия клиента назначьте одну-две практики на неделю.',
            ].map((t, i) => (
              <li key={t} className="flex items-start gap-3">
                <span
                  aria-hidden
                  className="inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-sm font-medium"
                >
                  {i + 1}
                </span>
                <span className="pt-0.5">{t}</span>
              </li>
            ))}
          </ol>
        </CardContent>
      </Card>
      <Card>
        <CardContent className="flex items-start gap-3 text-base">
          <span className="text-primary">
            <Svg svg={SHIELD} />
          </span>
          Вы видите только то, на что клиент дал согласие: сводку и заметки, которыми он поделился
          сам.
        </CardContent>
      </Card>
      <Actions>
        <Button asChild size="block">
          <Link to="/p/invite">Пригласить первого клиента</Link>
        </Button>
        <Button asChild size="block" variant="ghost" className="text-muted-foreground">
          <Link to="/p/clients">Позже</Link>
        </Button>
      </Actions>
    </Screen>
  );
}
