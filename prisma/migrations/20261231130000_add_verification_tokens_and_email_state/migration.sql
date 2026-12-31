CREATE TYPE "VerificationPrincipalType" AS ENUM ('USER', 'DONOR');
CREATE TYPE "VerificationTokenPurpose" AS ENUM ('PASSWORD_RESET', 'EMAIL_VERIFICATION');

ALTER TABLE "users"
  ADD COLUMN "email_verified_at" TIMESTAMP(3),
  ADD COLUMN "password_changed_at" TIMESTAMP(3);

ALTER TABLE "donors"
  ADD COLUMN "email_verified_at" TIMESTAMP(3),
  ADD COLUMN "password_changed_at" TIMESTAMP(3);

UPDATE "users" SET "email_verified_at" = CURRENT_TIMESTAMP WHERE "email_verified_at" IS NULL;
UPDATE "donors" SET "email_verified_at" = CURRENT_TIMESTAMP WHERE "email_verified_at" IS NULL;

CREATE TABLE "verification_tokens" (
  "id" TEXT NOT NULL,
  "principal_type" "VerificationPrincipalType" NOT NULL,
  "user_id" BIGINT,
  "donor_id" BIGINT,
  "email" VARCHAR(255) NOT NULL,
  "token_hash" TEXT NOT NULL,
  "purpose" "VerificationTokenPurpose" NOT NULL,
  "expires_at" TIMESTAMP(3) NOT NULL,
  "used_at" TIMESTAMP(3),
  "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

  CONSTRAINT "verification_tokens_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "verification_tokens_principal_check" CHECK (
    ("principal_type" = 'USER' AND "user_id" IS NOT NULL AND "donor_id" IS NULL)
    OR ("principal_type" = 'DONOR' AND "donor_id" IS NOT NULL AND "user_id" IS NULL)
  ),
  CONSTRAINT "verification_tokens_token_hash_key" UNIQUE ("token_hash"),
  CONSTRAINT "verification_tokens_user_id_fkey"
    FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT "verification_tokens_donor_id_fkey"
    FOREIGN KEY ("donor_id") REFERENCES "donors"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "verification_tokens_principal_type_purpose_idx"
  ON "verification_tokens"("principal_type", "purpose");
CREATE INDEX "verification_tokens_user_id_idx" ON "verification_tokens"("user_id");
CREATE INDEX "verification_tokens_donor_id_idx" ON "verification_tokens"("donor_id");
CREATE INDEX "verification_tokens_expires_at_idx" ON "verification_tokens"("expires_at");
