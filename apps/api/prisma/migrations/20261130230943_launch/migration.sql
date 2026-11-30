-- CreateEnum
CREATE TYPE "PilotStatus" AS ENUM ('ACCEPTED', 'QUEUED');

-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "delayNoticeAt" TIMESTAMP(3),
ADD COLUMN     "launchSentAt" TIMESTAMP(3),
ADD COLUMN     "pilotStatus" "PilotStatus",
ADD COLUMN     "unsubscribedAt" TIMESTAMP(3);
