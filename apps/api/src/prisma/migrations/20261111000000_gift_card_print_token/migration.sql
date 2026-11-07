-- Printable gift card links get their own 256-bit token (the 40-bit code stays for redemption).
ALTER TABLE "GiftCard" ADD COLUMN "printToken" TEXT;

-- Backfill existing cards (none in production yet) from two random UUIDs (crypto-random in PG 13+).
UPDATE "GiftCard"
SET "printToken" = translate(
  encode(sha256(convert_to(gen_random_uuid()::text || gen_random_uuid()::text, 'UTF8')), 'base64'),
  '+/=', '-_')
WHERE "printToken" IS NULL;

ALTER TABLE "GiftCard" ALTER COLUMN "printToken" SET NOT NULL;

-- CreateIndex
CREATE UNIQUE INDEX "GiftCard_printToken_key" ON "GiftCard"("printToken");
