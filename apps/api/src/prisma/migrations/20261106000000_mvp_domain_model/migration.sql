-- MVP domain model (ADR 0004): storytellers, weekly interview sessions over the phone,
-- per-speaker recordings and transcripts, chapters with approval, orders.
-- Prototype tables (Call, Items, SpeakerSegment, Ride) are dropped.

-- CreateEnum
CREATE TYPE "ProjectTier" AS ENUM ('BASIQUE', 'RACONTE', 'INTROSPECTION');

-- CreateEnum
CREATE TYPE "ProjectStatus" AS ENUM ('DRAFT', 'AWAITING_PAYMENT', 'ACTIVE', 'EDITING', 'PRINTING', 'DELIVERED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "InterviewMode" AS ENUM ('RELATIVE', 'AI');

-- CreateEnum
CREATE TYPE "GlossaryKind" AS ENUM ('PERSON', 'PLACE', 'OTHER');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('SCHEDULED', 'CALLING', 'IN_PROGRESS', 'COMPLETED', 'MISSED', 'FAILED', 'CANCELLED');

-- CreateEnum
CREATE TYPE "Speaker" AS ENUM ('STORYTELLER', 'INTERVIEWER');

-- CreateEnum
CREATE TYPE "TranscriptStatus" AS ENUM ('PENDING', 'PROCESSING', 'COMPLETED', 'FAILED');

-- CreateEnum
CREATE TYPE "ChapterStatus" AS ENUM ('DRAFT', 'AWAITING_APPROVAL', 'APPROVED', 'CHANGES_REQUESTED');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('PENDING', 'PAID', 'FAILED', 'REFUNDED', 'CANCELLED');

-- CreateTable
CREATE TABLE "Storyteller" (
    "id" TEXT NOT NULL,
    "firstname" TEXT NOT NULL,
    "lastname" TEXT NOT NULL,
    "phone" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Storyteller_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "Project" ADD COLUMN     "interviewMode" "InterviewMode" NOT NULL DEFAULT 'RELATIVE',
ADD COLUMN     "sessionsPlanned" INTEGER NOT NULL DEFAULT 12,
ADD COLUMN     "slotTime" TEXT,
ADD COLUMN     "slotWeekday" INTEGER,
ADD COLUMN     "status" "ProjectStatus" NOT NULL DEFAULT 'DRAFT',
ADD COLUMN     "storytellerId" TEXT,
ADD COLUMN     "tier" "ProjectTier" NOT NULL DEFAULT 'RACONTE',
ADD COLUMN     "timezone" TEXT NOT NULL DEFAULT 'Europe/Paris',
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- Data migration: prototype INTERVIEWEE members become the project's storyteller.
-- One storyteller per project; the CTE (referenced twice, so materialized once) maps
-- each project to its own new row instead of re-matching storytellers by name/phone.
WITH src AS (
  SELECT DISTINCT ON (pm."projectId")
    pm."projectId", gen_random_uuid()::text AS "id", u."firstname", u."lastname", COALESCE(u."phone", '') AS "phone"
  FROM "ProjectMember" pm JOIN "User" u ON u."id" = pm."userId"
  WHERE pm."role" = 'INTERVIEWEE'
  ORDER BY pm."projectId", pm."joinedAt", pm."id"
), ins AS (
  INSERT INTO "Storyteller" ("id", "firstname", "lastname", "phone", "createdAt")
  SELECT "id", "firstname", "lastname", "phone", CURRENT_TIMESTAMP FROM src
)
UPDATE "Project" p SET "storytellerId" = src."id"
FROM src
WHERE p."id" = src."projectId";

DELETE FROM "ProjectMember" WHERE "role" = 'INTERVIEWEE';

-- Projects created before payments existed are treated as active.
UPDATE "Project" SET "status" = 'ACTIVE';

-- Remove duplicate memberships before the unique index (keep the oldest; id breaks ties).
DELETE FROM "ProjectMember" a USING "ProjectMember" b
WHERE a."projectId" = b."projectId" AND a."userId" = b."userId" AND (a."joinedAt", a."id") > (b."joinedAt", b."id");

-- AlterEnum
BEGIN;
CREATE TYPE "ProjectRole_new" AS ENUM ('OWNER', 'MEMBER', 'VIEWER');
ALTER TABLE "ProjectMember" ALTER COLUMN "role" TYPE "ProjectRole_new" USING ("role"::text::"ProjectRole_new");
ALTER TYPE "ProjectRole" RENAME TO "ProjectRole_old";
ALTER TYPE "ProjectRole_new" RENAME TO "ProjectRole";
DROP TYPE "public"."ProjectRole_old";
COMMIT;

-- DropForeignKey
ALTER TABLE "Transcript" DROP CONSTRAINT "Transcript_callId_fkey";

-- DropForeignKey
ALTER TABLE "AuthProvider" DROP CONSTRAINT "AuthProvider_userId_fkey";

-- DropForeignKey
ALTER TABLE "Call" DROP CONSTRAINT "Call_createdBy_fkey";

-- DropForeignKey
ALTER TABLE "Call" DROP CONSTRAINT "Call_fromId_fkey";

-- DropForeignKey
ALTER TABLE "Call" DROP CONSTRAINT "Call_projectId_fkey";

-- DropForeignKey
ALTER TABLE "Call" DROP CONSTRAINT "Call_toId_fkey";

-- DropForeignKey
ALTER TABLE "Chapter" DROP CONSTRAINT "Chapter_projectId_fkey";

-- DropForeignKey
ALTER TABLE "Items" DROP CONSTRAINT "Items_transcriptId_fkey";

-- DropForeignKey
ALTER TABLE "ProjectMember" DROP CONSTRAINT "ProjectMember_projectId_fkey";

-- DropForeignKey
ALTER TABLE "SpeakerSegment" DROP CONSTRAINT "SpeakerSegment_transcriptId_fkey";

-- DropIndex
DROP INDEX "Transcript_callId_key";

-- Replace the prototype transcript table (call-based, no data worth keeping)
DROP TABLE "Transcript";
CREATE TABLE "Transcript" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "status" "TranscriptStatus" NOT NULL DEFAULT 'PENDING',
    "language" TEXT NOT NULL DEFAULT 'fr-FR',
    "text" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Transcript_pkey" PRIMARY KEY ("id")
);

-- AlterTable
ALTER TABLE "Chapter" ADD COLUMN     "approvedAt" TIMESTAMP(3),
ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "feedback" TEXT,
ADD COLUMN     "position" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN     "sessionId" TEXT,
ADD COLUMN     "status" "ChapterStatus" NOT NULL DEFAULT 'DRAFT',
ADD COLUMN     "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- AlterTable
ALTER TABLE "User" ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

-- DropTable
DROP TABLE "Call";

-- DropTable
DROP TABLE "Items";

-- DropTable
DROP TABLE "Ride";

-- DropTable
DROP TABLE "SpeakerSegment";

-- DropEnum
DROP TYPE "CallStatus";

-- DropEnum
DROP TYPE "StatusEnum";

-- CreateTable
CREATE TABLE "GlossaryTerm" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "term" TEXT NOT NULL,
    "kind" "GlossaryKind" NOT NULL DEFAULT 'OTHER',
    "note" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "GlossaryTerm_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "InterviewSession" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "sequence" INTEGER NOT NULL,
    "theme" TEXT,
    "scheduledAt" TIMESTAMP(3) NOT NULL,
    "status" "SessionStatus" NOT NULL DEFAULT 'SCHEDULED',
    "mode" "InterviewMode" NOT NULL,
    "interviewerUserId" TEXT,
    "roomName" TEXT,
    "startedAt" TIMESTAMP(3),
    "endedAt" TIMESTAMP(3),
    "failureReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "InterviewSession_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Recording" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "speaker" "Speaker" NOT NULL,
    "storageKey" TEXT NOT NULL,
    "durationSec" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Recording_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "TranscriptSegment" (
    "id" TEXT NOT NULL,
    "transcriptId" TEXT NOT NULL,
    "speaker" "Speaker" NOT NULL,
    "startMs" INTEGER NOT NULL,
    "endMs" INTEGER NOT NULL,
    "text" TEXT NOT NULL,
    "confidence" DOUBLE PRECISION,

    CONSTRAINT "TranscriptSegment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Order" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "tier" "ProjectTier" NOT NULL,
    "amountCents" INTEGER NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "status" "OrderStatus" NOT NULL DEFAULT 'PENDING',
    "provider" TEXT NOT NULL,
    "providerRef" TEXT,
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Storyteller_phone_idx" ON "Storyteller"("phone");

-- CreateIndex
CREATE UNIQUE INDEX "GlossaryTerm_projectId_term_key" ON "GlossaryTerm"("projectId", "term");

-- CreateIndex
CREATE UNIQUE INDEX "InterviewSession_roomName_key" ON "InterviewSession"("roomName");

-- CreateIndex
CREATE INDEX "InterviewSession_status_scheduledAt_idx" ON "InterviewSession"("status", "scheduledAt");

-- CreateIndex
CREATE UNIQUE INDEX "InterviewSession_projectId_sequence_key" ON "InterviewSession"("projectId", "sequence");

-- CreateIndex
CREATE UNIQUE INDEX "Recording_sessionId_speaker_key" ON "Recording"("sessionId", "speaker");

-- CreateIndex
CREATE INDEX "TranscriptSegment_transcriptId_startMs_idx" ON "TranscriptSegment"("transcriptId", "startMs");

-- CreateIndex
CREATE UNIQUE INDEX "Order_projectId_key" ON "Order"("projectId");

-- CreateIndex
CREATE UNIQUE INDEX "Order_providerRef_key" ON "Order"("providerRef");

-- CreateIndex
CREATE UNIQUE INDEX "Chapter_sessionId_key" ON "Chapter"("sessionId");

-- CreateIndex
CREATE INDEX "Chapter_projectId_position_idx" ON "Chapter"("projectId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "ProjectMember_projectId_userId_key" ON "ProjectMember"("projectId", "userId");

-- CreateIndex
CREATE UNIQUE INDEX "Transcript_sessionId_key" ON "Transcript"("sessionId");

-- AddForeignKey
ALTER TABLE "AuthProvider" ADD CONSTRAINT "AuthProvider_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Project" ADD CONSTRAINT "Project_storytellerId_fkey" FOREIGN KEY ("storytellerId") REFERENCES "Storyteller"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProjectMember" ADD CONSTRAINT "ProjectMember_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "GlossaryTerm" ADD CONSTRAINT "GlossaryTerm_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewSession" ADD CONSTRAINT "InterviewSession_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "InterviewSession" ADD CONSTRAINT "InterviewSession_interviewerUserId_fkey" FOREIGN KEY ("interviewerUserId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Recording" ADD CONSTRAINT "Recording_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "InterviewSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Transcript" ADD CONSTRAINT "Transcript_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "InterviewSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TranscriptSegment" ADD CONSTRAINT "TranscriptSegment_transcriptId_fkey" FOREIGN KEY ("transcriptId") REFERENCES "Transcript"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Chapter" ADD CONSTRAINT "Chapter_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Chapter" ADD CONSTRAINT "Chapter_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "InterviewSession"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Order" ADD CONSTRAINT "Order_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "Project"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
