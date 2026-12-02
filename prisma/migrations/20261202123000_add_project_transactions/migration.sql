CREATE TYPE "ProjectExpenseCategory" AS ENUM ('DIRECT_AID', 'PROCUREMENT', 'LOGISTICS', 'OPERATIONS', 'VOLUNTEERS', 'EMERGENCY', 'OTHER');

ALTER TYPE "UserRole" ADD VALUE 'PROJECT_MANAGER';

ALTER TABLE "donations" ADD COLUMN     "project_transaction_id" BIGINT;

ALTER TABLE "financial_transactions" ADD COLUMN     "project_transaction_id" BIGINT;

CREATE TABLE "project_transactions" (
    "id" BIGSERIAL NOT NULL,
    "project_id" BIGINT NOT NULL,
    "currency" VARCHAR(10) NOT NULL,
    "total_received" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "total_spent" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "balance" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "project_transactions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "project_expenses" (
    "id" BIGSERIAL NOT NULL,
    "project_transaction_id" BIGINT NOT NULL,
    "category" "ProjectExpenseCategory" NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "description" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" BIGINT NOT NULL,

    CONSTRAINT "project_expenses_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "project_transactions_project_id_currency_key" ON "project_transactions"("project_id", "currency");

CREATE INDEX "project_expenses_project_transaction_id_idx" ON "project_expenses"("project_transaction_id");

CREATE INDEX "donations_project_transaction_id_idx" ON "donations"("project_transaction_id");

CREATE INDEX "financial_transactions_project_transaction_id_idx" ON "financial_transactions"("project_transaction_id");

ALTER TABLE "donations" ADD CONSTRAINT "donations_project_transaction_id_fkey" FOREIGN KEY ("project_transaction_id") REFERENCES "project_transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "financial_transactions" ADD CONSTRAINT "financial_transactions_project_transaction_id_fkey" FOREIGN KEY ("project_transaction_id") REFERENCES "project_transactions"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "project_transactions" ADD CONSTRAINT "project_transactions_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "project_expenses" ADD CONSTRAINT "project_expenses_project_transaction_id_fkey" FOREIGN KEY ("project_transaction_id") REFERENCES "project_transactions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "project_expenses" ADD CONSTRAINT "project_expenses_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
