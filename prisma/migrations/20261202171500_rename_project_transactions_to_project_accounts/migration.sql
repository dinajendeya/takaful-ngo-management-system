ALTER TYPE "FinancialTransactionType" ADD VALUE 'PROJECT_EXPENSE';

ALTER TABLE "project_transactions" RENAME TO "project_accounts";
ALTER TABLE "project_accounts" RENAME CONSTRAINT "project_transactions_pkey" TO "project_accounts_pkey";
ALTER TABLE "project_accounts" RENAME CONSTRAINT "project_transactions_project_id_fkey" TO "project_accounts_project_id_fkey";
ALTER INDEX "project_transactions_project_id_currency_key" RENAME TO "project_accounts_project_id_currency_key";

ALTER TABLE "financial_transactions" RENAME COLUMN "project_transaction_id" TO "project_account_id";
ALTER TABLE "financial_transactions" RENAME CONSTRAINT "financial_transactions_project_transaction_id_fkey" TO "financial_transactions_project_account_id_fkey";
ALTER INDEX "financial_transactions_project_transaction_id_idx" RENAME TO "financial_transactions_project_account_id_idx";

ALTER TABLE "project_expenses" RENAME COLUMN "project_transaction_id" TO "project_account_id";
ALTER TABLE "project_expenses" RENAME CONSTRAINT "project_expenses_project_transaction_id_fkey" TO "project_expenses_project_account_id_fkey";
ALTER INDEX "project_expenses_project_transaction_id_idx" RENAME TO "project_expenses_project_account_id_idx";

ALTER TABLE "financial_transactions" ADD COLUMN "project_expense_id" BIGINT;
CREATE UNIQUE INDEX "financial_transactions_project_expense_id_key" ON "financial_transactions"("project_expense_id");
ALTER TABLE "financial_transactions"
ADD CONSTRAINT "financial_transactions_project_expense_id_fkey"
FOREIGN KEY ("project_expense_id") REFERENCES "project_expenses"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
