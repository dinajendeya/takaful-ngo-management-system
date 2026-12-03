INSERT INTO "financial_transactions" (
    "transaction_type",
    "amount",
    "currency",
    "notes",
    "created_at",
    "project_account_id",
    "project_expense_id",
    "created_by"
)
SELECT
    'PROJECT_EXPENSE',
    expense."amount",
    account."currency",
    expense."description",
    expense."created_at",
    expense."project_account_id",
    expense."id",
    expense."created_by"
FROM "project_expenses" AS expense
JOIN "project_accounts" AS account ON account."id" = expense."project_account_id";

ALTER TABLE "project_expenses" DROP CONSTRAINT "project_expenses_project_account_id_fkey";
DROP INDEX "project_expenses_project_account_id_idx";
ALTER TABLE "project_expenses" DROP COLUMN "project_account_id";
