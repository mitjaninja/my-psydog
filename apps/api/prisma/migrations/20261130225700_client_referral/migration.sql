-- AlterTable
ALTER TABLE "Invite" ADD COLUMN     "refCode" TEXT;

-- AlterTable
ALTER TABLE "Lead" ADD COLUMN     "refNudgedAt" TIMESTAMP(3),
ADD COLUMN     "refOpenedAt" TIMESTAMP(3),
ADD COLUMN     "refSentAt" TIMESTAMP(3);
