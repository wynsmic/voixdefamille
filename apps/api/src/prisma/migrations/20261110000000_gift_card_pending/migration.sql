-- AlterEnum
ALTER TYPE "GiftCardStatus" ADD VALUE 'PENDING';

-- DropIndex
DROP INDEX "Order_buyerEmail_idx";

-- AlterTable
ALTER TABLE "Order" ADD COLUMN     "checkoutUrl" TEXT,
ADD COLUMN     "requestIp" TEXT;

-- CreateIndex
CREATE INDEX "Order_buyerEmail_createdAt_idx" ON "Order"("buyerEmail", "createdAt");

-- CreateIndex
CREATE INDEX "Order_requestIp_createdAt_idx" ON "Order"("requestIp", "createdAt");

