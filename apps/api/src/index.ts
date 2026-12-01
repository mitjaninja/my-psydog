import cron from 'node-cron';
import { buildApp } from './app.js';
import { createBotSafely, setupBotProfile } from './bot/bot.js';
import { runLeadNudges, runRefNudges } from './bot/funnel.js';
import { loadConfig } from './config.js';
import { prisma } from './db.js';
import { logNotifier, telegramNotifier, type Notifier } from './notifier.js';
import { runReminders } from './reminders.js';
import { runWeekly } from './weekly.js';

const config = loadConfig();
// Неверная настройка бота (TELEGRAM_API_ROOT, TELEGRAM_PROXY) не должна ронять приложение:
// бот выключается с понятной ошибкой в логе, Mini App и API работают дальше.
const bot = config.botToken
  ? createBotSafely(
      config.botToken,
      config.webAppUrl,
      { prisma },
      { proxy: config.telegramProxy, apiRoot: config.telegramApiRoot },
      (msg) => console.error(msg),
    )
  : null;
const notifier: Notifier = bot
  ? telegramNotifier(bot.api, (e) => console.error('telegram send failed', e))
  : logNotifier((m) => console.log(m));
const app = buildApp({ config, prisma, notifier });

try {
  await app.listen({ port: config.port, host: '0.0.0.0' });
} catch (err) {
  app.log.error(err);
  process.exit(1);
}

if (bot) {
  if (config.webAppUrl.startsWith('https://')) {
    await setupBotProfile(bot, config.webAppUrl).catch((e) =>
      app.log.error(e, 'bot profile setup failed'),
    );
  } else {
    app.log.warn('WEBAPP_URL must be https:// - menu button and web_app buttons will not work');
  }
  // Long polling в том же процессе
  bot
    .start({ onStart: (me) => app.log.info(`bot @${me.username} started`) })
    .catch((e) => app.log.error(e, 'bot stopped - API keeps working'));
} else {
  app.log.warn('BOT_TOKEN is empty - bot is off, notifications go to the log');
}

// Раз в час, в начале часа
const reminders = cron.schedule('0 * * * *', () => {
  runReminders({ prisma, notifier, webAppUrl: config.webAppUrl })
    .then((sent) => sent.length && app.log.info({ sent: sent.length }, 'reminders sent'))
    .catch((e) => app.log.error(e, 'reminders failed'));
  runLeadNudges({ prisma, send: (tgId, text) => notifier.send(tgId, text) })
    .then((n) => n.length && app.log.info({ nudged: n.length }, 'bot nudges sent'))
    .catch((e) => app.log.error(e, 'bot nudges failed'));
  runRefNudges({
    prisma,
    botUsername: config.botUsername,
    reply: (tgId, r) => notifier.reply(tgId, r),
  })
    .then((n) => n.length && app.log.info({ refNudged: n.length }, 'psy reminders offered'))
    .catch((e) => app.log.error(e, 'psy reminders failed'));
  runWeekly({ prisma, webAppUrl: config.webAppUrl, reply: (tgId, r) => notifier.reply(tgId, r) })
    .then((n) => n.length && app.log.info({ weekly: n.length }, 'weekly practice sent'))
    .catch((e) => app.log.error(e, 'weekly practice failed'));
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, () => {
    reminders.stop();
    void Promise.resolve(bot?.stop())
      .then(() => app.close())
      .then(() => prisma.$disconnect())
      .then(() => process.exit(0));
  });
}
