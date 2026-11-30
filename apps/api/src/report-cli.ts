// pnpm --filter @psydog/api report         — отчёт за последние 7 дней в консоль.
// pnpm --filter @psydog/api report quotes  — анонимные цитаты из опроса (только с согласием).
import { loadConfig } from './config.js';
import { prisma } from './db.js';
import { decryptNote } from './lib/notes.js';
import { consentedQuotes, formatReport, marketingReport } from './report.js';

try {
  if (process.argv[2] === 'quotes') {
    const key = loadConfig().notesKey;
    for (const q of await consentedQuotes(prisma, (enc) => decryptNote(enc, key))) {
      console.log(`- ${q}`);
    }
  } else {
    console.log(formatReport(await marketingReport(prisma)));
  }
} finally {
  await prisma.$disconnect();
}
