ALTER TYPE "ProjectMonetaryAidStatus" ADD VALUE 'PENDING';
ALTER TYPE "ProjectMonetaryAidStatus" ADD VALUE 'COMPLETED';
ALTER TYPE "InventoryTransactionType" ADD VALUE 'DISTRIBUTION';

ALTER TABLE "project_monetary_aids"
ADD COLUMN "target_quantity" INTEGER NOT NULL DEFAULT 1;

ALTER TABLE "inventory_transactions"
ADD COLUMN "distribution_id" BIGINT;

CREATE INDEX "inventory_transactions_distribution_id_idx"
ON "inventory_transactions"("distribution_id");

ALTER TABLE "inventory_transactions"
ADD CONSTRAINT "inventory_transactions_distribution_id_fkey"
FOREIGN KEY ("distribution_id") REFERENCES "distributions"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
