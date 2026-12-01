/*
  Warnings:

  - You are about to drop the column `pilotStatus` on the `Lead` table. All the data in the column will be lost.
  - You are about to drop the column `pilotWelcomedAt` on the `Psychologist` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Lead" DROP COLUMN "pilotStatus";

-- AlterTable
ALTER TABLE "Psychologist" DROP COLUMN "pilotWelcomedAt";

-- DropEnum
DROP TYPE "PilotStatus";
