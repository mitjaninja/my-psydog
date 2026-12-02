// Шаг 49: сбросить человека по Telegram ID, чтобы он прошёл всё с начала.
//   на сервере: docker compose exec api pnpm exec tsx src/reset-user-cli.ts <telegram id>
import { prisma } from './db.js';
import { resetUser } from './resetUser.js';

const arg = process.argv[2] ?? '';
try {
  if (!/^\d{1,20}$/.test(arg)) {
    console.log('Укажите числовой Telegram ID: reset-user-cli.ts 123456789');
    process.exitCode = 1;
  } else {
    const r = await resetUser(prisma, BigInt(arg));
    if (!r.found)
      console.log('Такого пользователя в приложении нет; след в боте (если был) очищен.');
    else {
      console.log(`Сброшен: роль была ${r.role ?? 'не выбрана'}.`);
      if (r.role === 'PSYCHOLOGIST') {
        console.log(
          `Клиентов отвязано: ${r.detachedClients}, приглашений удалено: ${r.deletedInvites}.`,
        );
      }
      console.log('При следующем входе он пройдёт всё с начала.');
    }
  }
} finally {
  await prisma.$disconnect();
}
