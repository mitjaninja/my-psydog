// Инструмент команды для дня запуска (шаги 19, 24). Telegram ID не показываем — только код лида.
//   pnpm --filter @psydog/api launch plan                  — сколько человек в какой дорожке
//   pnpm --filter @psydog/api launch send                  — разослать сообщения дня запуска
//   pnpm --filter @psydog/api launch delay "25 ноября"     — одно сообщение о переносе
//   pnpm --filter @psydog/api launch psy                   — анкеты психологов (ответы, без Telegram ID)
import { Bot } from 'grammy';
import { loadConfig } from './config.js';
import { prisma } from './db.js';
import {
  launchPlan,
  runDelayNotice,
  runLaunch,
  SEGMENT_TITLE,
  type LaunchSegment,
} from './launch.js';
import { telegramNotifier } from './notifier.js';
import { telegramClientOptions } from './bot/telegramClient.js';

const [cmd, ...args] = process.argv.slice(2);

async function main() {
  if (cmd === 'plan') {
    const plan = await launchPlan(prisma);
    for (const [s, n] of Object.entries(plan))
      console.log(`${SEGMENT_TITLE[s as LaunchSegment]}: ${n}`);
    return;
  }
  if (cmd === 'psy') {
    const leads = await prisma.lead.findMany({
      where: { branch: 'PSYCHOLOGIST' },
      orderBy: { psyFormAt: 'asc' },
    });
    for (const l of leads) {
      const form = l.psyFormAt
        ? `${l.psyMethod} · ${l.psyClients} клиентов · домашка: ${l.psyHomework}`
        : 'анкета не заполнена';
      console.log(`${l.refCode}  ${form}`);
    }
    return;
  }
  if (cmd === 'send' || cmd === 'delay') {
    const config = loadConfig();
    if (!config.botToken) throw new Error('Нужен BOT_TOKEN');
    if (!config.botUsername || !config.webAppUrl.startsWith('https://')) {
      throw new Error('Нужны BOT_USERNAME и https:// WEBAPP_URL');
    }
    const notifier = telegramNotifier(
      new Bot(config.botToken, {
        client: telegramClientOptions({
          proxy: config.telegramProxy,
          apiRoot: config.telegramApiRoot,
        }),
      }).api,
      (e) => console.error(e),
    );
    const deps = {
      prisma,
      botUsername: config.botUsername,
      webAppUrl: config.webAppUrl,
      reply: notifier.reply,
    };
    if (cmd === 'send') console.log(await runLaunch(deps));
    else {
      if (!args[0]) throw new Error('Укажите новую дату, например "25 ноября"');
      console.log(await runDelayNotice(deps, args[0]));
    }
    return;
  }
  console.log('Команды: plan | send | delay "<дата>" | psy');
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
