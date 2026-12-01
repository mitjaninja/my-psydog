-- DropForeignKey
ALTER TABLE "Client" DROP CONSTRAINT "Client_psychologistId_fkey";

-- AlterTable
ALTER TABLE "Client" ALTER COLUMN "psychologistId" DROP NOT NULL,
ALTER COLUMN "alias" DROP NOT NULL;

-- AddForeignKey
ALTER TABLE "Client" ADD CONSTRAINT "Client_psychologistId_fkey" FOREIGN KEY ("psychologistId") REFERENCES "Psychologist"("id") ON DELETE SET NULL ON UPDATE CASCADE;
