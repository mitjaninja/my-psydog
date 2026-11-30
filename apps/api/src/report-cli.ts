// pnpm --filter @psydog/api report — отчёт за последние 7 дней в консоль.
import { prisma } from './db.js';
import { formatReport, marketingReport } from './report.js';

try {
  console.log(formatReport(await marketingReport(prisma)));
} finally {
  await prisma.$disconnect();
}
