-- Users who sign in without a phone number (e.g. Google accounts) were
-- stored with phone = '' and the second one violated the unique index.
-- NULLs do not collide on a unique index in PostgreSQL.
ALTER TABLE "User" ALTER COLUMN "phone" DROP NOT NULL;
UPDATE "User" SET "phone" = NULL WHERE "phone" = '';
