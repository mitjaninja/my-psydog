-- CreateEnum
CREATE TYPE "WeeklyFrequency" AS ENUM ('WEEKLY', 'BIWEEKLY', 'OFF');

-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "lastWeeklyAt" TIMESTAMP(3),
ADD COLUMN     "weeklyFreq" "WeeklyFrequency" NOT NULL DEFAULT 'WEEKLY',
ADD COLUMN     "weeklyPracticeId" TEXT;
