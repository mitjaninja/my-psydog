import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import type { ClientSettings, SettingsBody } from '@psydog/shared';
import { ReminderPicker } from '@/components/ReminderPicker';
import { ErrorNote, Loading, Screen } from '@/components/layout';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Label } from '@/components/ui/label';
import { api } from '@/lib/api';
import { useMe } from '@/lib/me';

export function Settings() {
  const settings = useQuery({
    queryKey: ['client', 'settings'],
    queryFn: () => api<ClientSettings>('/client/settings'),
  });
  const [hour, setHour] = useState<number | null>(null);
  const navigate = useNavigate();
  const me = useMe();
  const qc = useQueryClient();

  useEffect(() => {
    if (settings.data) {
      setHour(settings.data.reminderHour);
    }
  }, [settings.data]);

  const save = useMutation({
    mutationFn: () => {
      const body: SettingsBody = { reminderHour: hour };
      return api<ClientSettings>('/client/settings', {
        method: 'PATCH',
        body: JSON.stringify(body),
      });
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ['client'] }),
  });

  // Ф10: согласие на анонимную цитату из опроса — отзывается одним нажатием
  const revokeQuote = useMutation({
    mutationFn: () => api('/client/survey/quote', { method: 'DELETE' }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['client', 'settings'] }),
  });

  const wipe = useMutation({
    mutationFn: () => api('/client/data', { method: 'DELETE' }),
    onSuccess: async () => {
      qc.clear();
      navigate('/', { replace: true });
    },
  });

  if (settings.isPending) return <Loading />;

  return (
    <Screen title="Настройки" tabs="client">
      <Card>
        <CardContent className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="reminder">Напоминание</Label>
            <ReminderPicker id="reminder" value={hour} onChange={setHour} />
          </div>
          <Button size="block" disabled={save.isPending} onClick={() => save.mutate()}>
            {save.isSuccess ? 'Сохранено' : 'Сохранить'}
          </Button>
          {save.isError && <ErrorNote />}
        </CardContent>
      </Card>

      {/* Шаг 25: без психолога — подключить его можно в любой момент */}
      {me.data?.client && !me.data.client.hasPsychologist && (
        <Card>
          <CardHeader>
            <CardTitle>Психолог</CardTitle>
            <CardDescription>
              Пушок живёт у тебя и без психолога. Если захочешь, психолога можно подключить - он
              увидит сводку только с твоего согласия.
            </CardDescription>
          </CardHeader>
          <CardFooter className="flex flex-col gap-2 border-t-0 bg-transparent pb-4">
            <Button asChild size="block" variant="outline">
              <Link to="/show-psy">У меня есть психолог</Link>
            </Button>
            <Button asChild size="block" variant="ghost" className="text-muted-foreground">
              <Link to="/how-to-choose">Как выбрать психолога</Link>
            </Button>
          </CardFooter>
        </Card>
      )}

      {settings.data?.quoteConsent && (
        <Card>
          <CardHeader>
            <CardTitle>Согласие на цитирование</CardTitle>
            <CardDescription>
              Ты разрешил(а) анонимно процитировать ответ из опроса. Можно передумать - тогда мы его
              не используем.
            </CardDescription>
          </CardHeader>
          <CardFooter className="border-t-0 bg-transparent pb-4">
            <Button
              size="block"
              variant="outline"
              disabled={revokeQuote.isPending}
              onClick={() => revokeQuote.mutate()}
            >
              Отозвать согласие
            </Button>
          </CardFooter>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Удалить мои данные</CardTitle>
          <CardDescription>
            Удалятся все отметки, практики, заметки и согласия. Психолог больше не увидит сводку.
            Вернуть их не получится.
          </CardDescription>
        </CardHeader>
        <CardFooter className="border-t-0 bg-transparent pb-4">
          <AlertDialog>
            <AlertDialogTrigger asChild>
              <Button size="block" variant="outline">
                Удалить данные
              </Button>
            </AlertDialogTrigger>
            <AlertDialogContent>
              <AlertDialogHeader>
                <AlertDialogTitle>Удалить всё?</AlertDialogTitle>
                <AlertDialogDescription>
                  Отметки, практики, заметки и согласия удалятся без возможности восстановления.
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Оставить</AlertDialogCancel>
                <AlertDialogAction disabled={wipe.isPending} onClick={() => wipe.mutate()}>
                  Да, удалить всё
                </AlertDialogAction>
              </AlertDialogFooter>
            </AlertDialogContent>
          </AlertDialog>
        </CardFooter>
        {wipe.isError && (
          <CardContent>
            <ErrorNote />
          </CardContent>
        )}
      </Card>
    </Screen>
  );
}
