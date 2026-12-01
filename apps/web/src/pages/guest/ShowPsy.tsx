// Шаг 17 (Ф4): «Покажи Пушка психологу». Клиент сам отправляет сообщение через «Поделиться»
// Телеграма — в чат, где они обычно общаются. В ссылке нет имени: психолог узнает клиента по сообщению.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useMutation, useQuery } from '@tanstack/react-query';
import type { ShowPsyResponse } from '@psydog/shared';
import { Character } from '@/components/Character';
import { CrisisButton } from '@/components/CrisisButton';
import { NoteQuote } from '@/components/NoteQuote';
import { Actions, ErrorNote, Hint, Loading, Screen } from '@/components/layout';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { api } from '@/lib/api';
import { openTgLink } from '@/lib/telegram';
import { useMe } from '@/lib/me';

const ENVELOPE = `<svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><path d="M14.2 3H9.8C5.65 3 3.58 3 2.29 4.32 1 5.64 1 7.76 1 12s0 6.36 1.29 7.68C3.58 21 5.65 21 9.8 21h4.4c4.15 0 6.22 0 7.51-1.32C23 18.36 23 16.24 23 12s0-6.36-1.29-7.68C20.42 3 18.35 3 14.2 3Z" opacity=".5"/><path d="M19.13 8.03a.82.82 0 0 0-1.06-1.27l-2.37 1.98c-1.03.86-1.74 1.45-2.34 1.84-.58.37-.98.5-1.36.5-.38 0-.77-.13-1.36-.5-.6-.39-1.31-.98-2.34-1.84L5.93 6.77a.82.82 0 1 0-1.06 1.26l2.42 2.02c.97.81 1.76 1.47 2.46 1.92.73.47 1.43.76 2.25.76.81 0 1.52-.3 2.25-.76.7-.45 1.49-1.11 2.46-1.92l2.42-2.02Z"/></g></svg>`;

const SHARE = `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><g fill="currentColor"><g opacity=".5"><path d="M8.47 12.95a.75.75 0 0 1 1.04-.22l5.8 3.78a.75.75 0 1 1-.82 1.26l-5.8-3.78a.75.75 0 0 1-.22-1.04Z"/><path d="M8.47 11.05a.75.75 0 0 1 .22-1.04l5.8-3.78a.75.75 0 1 1 .82 1.26l-5.8 3.78a.75.75 0 0 1-1.04-.22Z"/></g><circle cx="17" cy="18.5" r="3.25"/><circle cx="7" cy="12" r="3.25"/><circle cx="17" cy="5.5" r="3.25"/></g></svg>`;

const Icon = ({ svg, className }: { svg: string; className?: string }) => (
  <span className={className} aria-hidden dangerouslySetInnerHTML={{ __html: svg }} />
);

function shareUrl(link: string, text: string) {
  return `https://t.me/share/url?url=${encodeURIComponent(link)}&text=${encodeURIComponent(text)}`;
}

export function ShowPsy() {
  const navigate = useNavigate();
  const data = useQuery({
    queryKey: ['guest', 'show-psy'],
    queryFn: () => api<ShowPsyResponse>('/guest/show-psy'),
  });
  const [text, setText] = useState<string | null>(null);
  const [editing, setEditing] = useState(false);

  const send = useMutation({
    mutationFn: () => api('/guest/show-psy/sent', { method: 'POST' }),
    onSuccess: () => navigate('/show-psy/sent', { replace: true }),
  });

  if (data.isPending) return <Loading />;
  if (!data.data)
    return (
      <Screen>
        <ErrorNote />
      </Screen>
    );
  const message = text ?? data.data.message;
  const link = data.data.link;

  return (
    <Screen>
      <p className="text-sm tracking-[0.2em] text-muted-foreground uppercase">Пушок / психологу</p>
      <div className="relative mx-auto mt-2">
        <Character mood="JOYFUL" size={170} />
        <span className="absolute right-[-6px] bottom-4 flex size-14 items-center justify-center rounded-full bg-card text-primary shadow-card">
          <Icon svg={ENVELOPE} className="flex" />
        </span>
      </div>
      <h1 className="mt-2 text-[44px] leading-none font-bold tracking-tight">
        Покажи Пушка психологу
      </h1>
      <p className="text-base text-muted-foreground">
        Отправишь сама(сам) через меню Телеграма - в чат, где вы обычно общаетесь.
      </p>
      <p className="text-sm tracking-[0.2em] text-muted-foreground uppercase">
        так будет выглядеть сообщение
      </p>
      <Card>
        <CardContent className="flex flex-col gap-2.5">
          {editing ? (
            <Textarea
              autoFocus
              maxLength={600}
              className="min-h-36 text-lg"
              aria-label="Текст сообщения психологу"
              value={message}
              onChange={(e) => setText(e.target.value)}
            />
          ) : (
            <NoteQuote>{message}</NoteQuote>
          )}
          <p className="font-mono text-sm break-all text-muted-foreground">
            {link.replace('https://', '')}
          </p>
          <Hint className="text-base">
            В ссылке нет твоего имени. Психолог узнает тебя только по сообщению.
          </Hint>
        </CardContent>
      </Card>
      <Actions>
        <Button
          size="block"
          disabled={send.isPending || !message.trim()}
          onClick={() => {
            // «Поделиться» открываем сразу по нажатию — иначе Телеграм может его заблокировать
            openTgLink(shareUrl(link, message.trim()));
            send.mutate();
          }}
        >
          <Icon svg={SHARE} className="flex" />
          Отправить
        </Button>
        {send.isError && <ErrorNote />}
        <Button
          size="block"
          variant="ghost"
          className="text-muted-foreground"
          onClick={() => setEditing((v) => !v)}
        >
          {editing ? 'Готово' : 'Изменить текст'}
        </Button>
        <CrisisButton guest />
      </Actions>
    </Screen>
  );
}

export function ShowPsySent() {
  const navigate = useNavigate();
  const isClient = useMe().data?.role === 'CLIENT';
  return (
    <Screen>
      <Character mood="JOYFUL" waving size={240} />
      <p className="mt-2 text-[36px] leading-none font-bold">Отправлено!</p>
      <p className="text-lg">Как только психолог подключится, Пушок сразу тебе напишет.</p>
      <Hint className="text-base">
        Психолог не обязан ответить быстро. Если он не откроет ссылку за неделю, Пушок один раз
        предложит напомнить.
      </Hint>
      <Actions>
        {/* Уже живёт с Пушком (шаг 25) — домой; иначе можно начать, не дожидаясь психолога */}
        {isClient ? (
          <Button size="block" onClick={() => navigate('/home')}>
            К Пушку
          </Button>
        ) : (
          <Button size="block" onClick={() => navigate('/start-solo')}>
            Начать, не дожидаясь психолога
          </Button>
        )}
        <CrisisButton guest />
      </Actions>
    </Screen>
  );
}
