// Шаг 38: бот пишет постепенно, как живой собеседник, а не пачкой сообщений.
// Первое сообщение уходит сразу, перед каждым следующим — «печатает…» и пауза по длине текста.
// Обработчик бота не ждёт пауз: опрос Telegram идёт по очереди, и чужие сообщения не должны стоять.

/** Пауза перед сообщением, мс: короткое — около секунды, длинное — не больше 2,5 секунды. */
export function pauseBefore(text: string): number {
  return Math.min(2500, 700 + text.length * 15);
}

export interface PacedSender<T> {
  send: (item: T) => Promise<void>;
  typing: () => Promise<void>;
  textOf: (item: T) => string;
  sleep?: (ms: number) => Promise<void>;
  onError?: (e: unknown) => void;
}

const sleepMs = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

// Очередь на чат: если человек нажал кнопку, пока Пушок ещё «печатает», новые ответы встают после старых
const queues = new Map<string, Promise<void>>();

/**
 * Отправить ответы по очереди. Возвращает промис отправки ПЕРВОГО сообщения (его можно ждать),
 * остальные досылаются в фоне; `done` — когда отправлено всё.
 */
export function sendPaced<T>(chat: string, items: T[], s: PacedSender<T>) {
  const sleep = s.sleep ?? sleepMs;
  const prev = queues.get(chat) ?? Promise.resolve();
  let firstSent!: () => void;
  const first = new Promise<void>((r) => (firstSent = r));
  const done = prev
    .then(async () => {
      for (const [i, item] of items.entries()) {
        if (i > 0) {
          await s.typing().catch(() => undefined);
          await sleep(pauseBefore(s.textOf(item)));
        }
        await s.send(item);
        if (i === 0) firstSent();
      }
    })
    .catch((e) => s.onError?.(e))
    .finally(() => {
      firstSent();
      if (queues.get(chat) === done) queues.delete(chat);
    });
  queues.set(chat, done);
  return { first, done };
}
