-- CreateEnum
CREATE TYPE "GuiltAnswer" AS ENUM ('NEVER', 'SOMETIMES', 'OFTEN');

-- CreateTable
CREATE TABLE "Survey" (
    "id" TEXT NOT NULL,
    "clientId" TEXT NOT NULL,
    "wave" INTEGER NOT NULL,
    "shownAt" TIMESTAMP(3),
    "snoozeCount" INTEGER NOT NULL DEFAULT 0,
    "snoozedUntil" TIMESTAMP(3),
    "closedAt" TIMESTAMP(3),
    "completedAt" TIMESTAMP(3),
    "guilt" "GuiltAnswer",
    "ease" INTEGER,
    "changeEnc" TEXT,
    "quoteConsent" BOOLEAN,
    "quoteAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Survey_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Survey_clientId_wave_key" ON "Survey"("clientId", "wave");

-- AddForeignKey
ALTER TABLE "Survey" ADD CONSTRAINT "Survey_clientId_fkey" FOREIGN KEY ("clientId") REFERENCES "Client"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
