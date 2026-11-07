-- AlterTable
ALTER TABLE "GiftCard" ADD COLUMN     "nextSendAttemptAt" TIMESTAMPTZ(3),
ADD COLUMN     "sendAttempts" INTEGER NOT NULL DEFAULT 0;

