-- CreateEnum
CREATE TYPE "LeadBranch" AS ENUM ('HAS_PSY', 'NO_PSY', 'PSYCHOLOGIST');

-- CreateTable
CREATE TABLE "Lead" (
    "tgId" BIGINT NOT NULL,
    "source" TEXT,
    "branch" "LeadBranch",
    "branchAt" TIMESTAMP(3),
    "refCode" TEXT NOT NULL,
    "nudgedAt" TIMESTAMP(3),
    "psyMethod" TEXT,
    "psyClients" TEXT,
    "psyHomework" TEXT,
    "psyFormAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Lead_pkey" PRIMARY KEY ("tgId")
);

-- CreateTable
CREATE TABLE "LeadSource" (
    "id" TEXT NOT NULL,
    "tgId" BIGINT NOT NULL,
    "label" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LeadSource_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Event" (
    "id" TEXT NOT NULL,
    "tgId" BIGINT,
    "name" TEXT NOT NULL,
    "props" JSONB,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Event_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Lead_refCode_key" ON "Lead"("refCode");

-- CreateIndex
CREATE INDEX "Event_name_createdAt_idx" ON "Event"("name", "createdAt");

-- AddForeignKey
ALTER TABLE "LeadSource" ADD CONSTRAINT "LeadSource_tgId_fkey" FOREIGN KEY ("tgId") REFERENCES "Lead"("tgId") ON DELETE RESTRICT ON UPDATE CASCADE;
