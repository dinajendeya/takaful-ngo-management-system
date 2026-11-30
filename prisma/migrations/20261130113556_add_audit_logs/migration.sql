/*
  Warnings:

  - You are about to drop the column `donation_type` on the `donations` table. All the data in the column will be lost.
  - You are about to drop the column `allocated_quantity` on the `project_parcels` table. All the data in the column will be lost.
  - You are about to drop the `legacy_family_requests` table. If the table is not empty, all the data it contains will be lost.

*/
-- CreateEnum
CREATE TYPE "AuditAction" AS ENUM ('LOGIN', 'LOGIN_FAILED', 'LOGOUT', 'CREATE', 'UPDATE', 'DELETE', 'VERIFY', 'REJECT', 'APPROVE', 'CANCEL', 'SUSPEND', 'DISTRIBUTE', 'RECEIVE', 'TRANSFER', 'PROCESS');

-- CreateEnum
CREATE TYPE "AuditEntityType" AS ENUM ('USER', 'BRANCH', 'FAMILY', 'FAMILY_MEMBER', 'FAMILY_REQUEST', 'CATEGORY', 'ITEM', 'INVENTORY', 'INVENTORY_TRANSACTION', 'PARCEL', 'PROJECT', 'PROJECT_PARCEL', 'DISTRIBUTION', 'DONOR', 'DONOR_ACCOUNT', 'DONATION', 'FINANCIAL_ACCOUNT', 'EXPENSE_CATEGORY', 'FINANCIAL_TRANSACTION');

-- AlterEnum
ALTER TYPE "ProjectStatus" ADD VALUE 'PAUSED';

-- AlterTable
ALTER TABLE "categories" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "donations" DROP COLUMN "donation_type";

-- AlterTable
ALTER TABLE "inventories" ALTER COLUMN "updated_at" DROP DEFAULT;

-- AlterTable
ALTER TABLE "project_parcels" DROP COLUMN "allocated_quantity",
ALTER COLUMN "available_quantity" SET DEFAULT 0;

-- DropTable
DROP TABLE "legacy_family_requests";

-- DropEnum
DROP TYPE "DonationType";

-- CreateTable
CREATE TABLE "audit_logs" (
    "id" BIGSERIAL NOT NULL,
    "user_id" BIGINT,
    "action" "AuditAction" NOT NULL,
    "entity_type" "AuditEntityType" NOT NULL,
    "entity_id" BIGINT NOT NULL,
    "old_values" JSONB,
    "new_values" JSONB,
    "ip_address" VARCHAR(100),
    "user_agent" VARCHAR(255),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "audit_logs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "audit_logs_user_id_idx" ON "audit_logs"("user_id");

-- CreateIndex
CREATE INDEX "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type", "entity_id");

-- CreateIndex
CREATE INDEX "audit_logs_action_idx" ON "audit_logs"("action");

-- CreateIndex
CREATE INDEX "audit_logs_created_at_idx" ON "audit_logs"("created_at");

-- AddForeignKey
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- RenameIndex
ALTER INDEX "family_received_parcels_distribution_id_family_id_parcel_templa" RENAME TO "family_received_parcels_distribution_id_family_id_parcel_te_key";
