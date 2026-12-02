UPDATE "financial_transactions" AS financial_transaction
SET "project_transaction_id" = donation."project_transaction_id"
FROM "donations" AS donation
WHERE financial_transaction."donation_id" = donation."id"
  AND financial_transaction."project_transaction_id" IS NULL
  AND donation."project_transaction_id" IS NOT NULL;

ALTER TABLE "donations" DROP CONSTRAINT "donations_project_transaction_id_fkey";

DROP INDEX "donations_project_transaction_id_idx";

ALTER TABLE "donations" DROP COLUMN "project_transaction_id";
