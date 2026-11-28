CREATE TYPE "FinancialTransactionType" AS ENUM ('DONATION', 'ALLOCATION', 'EXPENSE', 'TRANSFER');

CREATE TABLE "financial_accounts" (
    "id" BIGSERIAL NOT NULL,
    "name" VARCHAR(255) NOT NULL,
    "currency" VARCHAR(10) NOT NULL DEFAULT 'USD',
    "description" TEXT,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "financial_accounts_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "expense_categories" (
    "id" BIGSERIAL NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,

    CONSTRAINT "expense_categories_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "financial_transactions" (
    "id" BIGSERIAL NOT NULL,
    "transaction_type" "FinancialTransactionType" NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "currency" VARCHAR(10) NOT NULL DEFAULT 'USD',
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "source_account_id" BIGINT,
    "destination_account_id" BIGINT,
    "project_id" BIGINT,
    "expense_category_id" BIGINT,
    "donation_id" BIGINT,
    "created_by" BIGINT NOT NULL,

    CONSTRAINT "financial_transactions_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "expense_categories_name_key" ON "expense_categories"("name");
CREATE UNIQUE INDEX "financial_transactions_donation_id_key" ON "financial_transactions"("donation_id");
CREATE INDEX "financial_transactions_donation_id_idx" ON "financial_transactions"("donation_id");
CREATE INDEX "financial_transactions_project_id_idx" ON "financial_transactions"("project_id");

ALTER TABLE "financial_transactions"
ADD CONSTRAINT "financial_transactions_source_account_id_fkey"
FOREIGN KEY ("source_account_id") REFERENCES "financial_accounts"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "financial_transactions"
ADD CONSTRAINT "financial_transactions_destination_account_id_fkey"
FOREIGN KEY ("destination_account_id") REFERENCES "financial_accounts"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "financial_transactions"
ADD CONSTRAINT "financial_transactions_project_id_fkey"
FOREIGN KEY ("project_id") REFERENCES "projects"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "financial_transactions"
ADD CONSTRAINT "financial_transactions_expense_category_id_fkey"
FOREIGN KEY ("expense_category_id") REFERENCES "expense_categories"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "financial_transactions"
ADD CONSTRAINT "financial_transactions_donation_id_fkey"
FOREIGN KEY ("donation_id") REFERENCES "donations"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "financial_transactions"
ADD CONSTRAINT "financial_transactions_created_by_fkey"
FOREIGN KEY ("created_by") REFERENCES "users"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
