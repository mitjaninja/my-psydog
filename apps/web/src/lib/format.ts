/** Дата момента; timeZone — чтобы показывать дни так, как их прожил клиент. */
export function formatDate(iso: string, timeZone?: string) {
  return new Date(iso).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', timeZone });
}

/** Для дат вида YYYY-MM-DD (локальная дата клиента). */
export function formatDay(date: string) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    weekday: 'short',
    timeZone: 'UTC',
  });
}

/** YYYY-MM-DD → «18 сентября» (без дня недели). */
export function formatDayMonth(date: string) {
  return new Date(`${date}T12:00:00Z`).toLocaleDateString('ru-RU', {
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
}

/** Русское склонение по числу: 1 день, 2 дня, 5 дней. */
export function plural(n: number, one: string, few: string, many: string) {
  const a = n % 10;
  const b = n % 100;
  if (a === 1 && b !== 11) return one;
  if (a >= 2 && a <= 4 && (b < 12 || b > 14)) return few;
  return many;
}
