-- CreateEnum
CREATE TYPE "PrincipalType" AS ENUM ('USER', 'FAMILY', 'DONOR');

-- DropForeignKey
ALTER TABLE "audit_logs" DROP CONSTRAINT "audit_logs_user_id_fkey";

-- AlterTable
ALTER TABLE "audit_logs" ADD COLUMN "principal_type" "PrincipalType";

-- Backfill existing user-linked audit rows
UPDATE "audit_logs"
SET "principal_type" = 'USER'
WHERE "user_id" IS NOT NULL;

-- CreateIndex
CREATE INDEX "audit_logs_principal_type_user_id_idx" ON "audit_logs"("principal_type", "user_id");
