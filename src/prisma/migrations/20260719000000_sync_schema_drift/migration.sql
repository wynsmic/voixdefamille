-- Sync migration history with schema drift introduced via `prisma db push`.
-- Written idempotently: safe on fresh databases AND on databases that
-- already received these changes through db push.

-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "StatusEnum" AS ENUM ('PENDING', 'COMPLETED', 'FAILED', 'PROCESSING');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- CreateEnum
DO $$ BEGIN
  CREATE TYPE "CallStatus" AS ENUM ('INITIATED', 'RINGING', 'ANSWERED', 'COMPLETED', 'MISSED', 'REJECTED', 'BUSY');
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AlterTable
ALTER TABLE "Call" DROP COLUMN IF EXISTS "recordingUrl";
ALTER TABLE "Call" ADD COLUMN IF NOT EXISTS "deletedAt" TIMESTAMP(3);
ALTER TABLE "Call" ADD COLUMN IF NOT EXISTS "dialId" TEXT;
ALTER TABLE "Call" ADD COLUMN IF NOT EXISTS "duration" INTEGER;
ALTER TABLE "Call" ADD COLUMN IF NOT EXISTS "fromId" TEXT NOT NULL;
ALTER TABLE "Call" ADD COLUMN IF NOT EXISTS "recordPath" TEXT;
ALTER TABLE "Call" ADD COLUMN IF NOT EXISTS "status" "CallStatus";
ALTER TABLE "Call" ADD COLUMN IF NOT EXISTS "summary" TEXT;
ALTER TABLE "Call" ADD COLUMN IF NOT EXISTS "title" TEXT;
ALTER TABLE "Call" ADD COLUMN IF NOT EXISTS "toId" TEXT NOT NULL;
ALTER TABLE "Call" ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMP(3) NOT NULL;

-- AlterTable
ALTER TABLE "Transcript" ADD COLUMN IF NOT EXISTS "status" "StatusEnum" NOT NULL DEFAULT 'PENDING';
ALTER TABLE "Transcript" ADD COLUMN IF NOT EXISTS "text" TEXT;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "Call" ADD CONSTRAINT "Call_fromId_fkey" FOREIGN KEY ("fromId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;

-- AddForeignKey
DO $$ BEGIN
  ALTER TABLE "Call" ADD CONSTRAINT "Call_toId_fkey" FOREIGN KEY ("toId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
EXCEPTION WHEN duplicate_object THEN NULL;
END $$;
