ALTER TYPE "FinancialTransactionType" ADD VALUE 'PROJECT_DESIGNATED_DONATION';

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM "financial_accounts"
        WHERE "currency" NOT IN ('ILS', 'USD', 'JOD')
    ) OR EXISTS (
        SELECT 1
        FROM "donor_accounts"
        WHERE "currency" NOT IN ('ILS', 'USD', 'JOD')
    ) OR EXISTS (
        SELECT 1
        FROM "financial_transactions"
        WHERE "currency" NOT IN ('ILS', 'USD', 'JOD')
    ) THEN
        RAISE EXCEPTION 'Cannot restrict currencies: existing account or transaction uses a currency outside ILS, USD, JOD';
    END IF;
END $$;

CREATE TABLE "project_funds" (
    "id" BIGSERIAL NOT NULL,
    "project_id" BIGINT NOT NULL,
    "financial_account_id" BIGINT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "project_funds_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "projects" ADD COLUMN "project_manager_id" BIGINT;
CREATE INDEX "projects_project_manager_id_idx" ON "projects"("project_manager_id");
ALTER TABLE "projects"
ADD CONSTRAINT "projects_project_manager_id_fkey"
FOREIGN KEY ("project_manager_id") REFERENCES "users"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "financial_transactions" ADD COLUMN "project_fund_id" BIGINT;
ALTER TABLE "project_expenses" ADD COLUMN "project_fund_id" BIGINT;

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM "project_accounts" AS project_account
        WHERE NOT EXISTS (
            SELECT 1
            FROM "financial_accounts" AS financial_account
            WHERE financial_account."currency" = project_account."currency"
        )
    ) THEN
        RAISE EXCEPTION 'Cannot migrate project accounts: no financial account exists with a matching currency';
    END IF;
    IF EXISTS (
        SELECT 1
        FROM "project_accounts" AS project_account
        WHERE NOT EXISTS (
            SELECT 1
            FROM "financial_transactions" AS financial_transaction
            WHERE financial_transaction."project_account_id" = project_account."id"
        )
    ) THEN
        RAISE EXCEPTION 'Cannot migrate project accounts without ledger entries; reconcile these accounts before migrating';
    END IF;
    IF EXISTS (
        SELECT 1
        FROM "financial_transactions" AS financial_transaction
        JOIN "project_accounts" AS project_account
          ON project_account."id" = financial_transaction."project_account_id"
        JOIN "financial_accounts" AS financial_account
          ON financial_account."id" = COALESCE(
              financial_transaction."destination_account_id",
              financial_transaction."source_account_id"
          )
        WHERE financial_account."currency" <> project_account."currency"
    ) THEN
        RAISE EXCEPTION 'Cannot migrate project ledger entries linked to financial accounts with a different currency';
    END IF;
    IF EXISTS (
        SELECT 1
        FROM "financial_transactions" AS project_expense
        JOIN "project_accounts" AS project_account
          ON project_account."id" = project_expense."project_account_id"
        WHERE project_expense."transaction_type" = 'PROJECT_EXPENSE'
          AND project_expense."source_account_id" IS NULL
          AND (
              (
                  SELECT COUNT(DISTINCT COALESCE(related."destination_account_id", related."source_account_id"))
                  FROM "financial_transactions" AS related
                  WHERE related."project_account_id" = project_account."id"
                    AND COALESCE(related."destination_account_id", related."source_account_id") IS NOT NULL
              ) > 1
              OR (
                  NOT EXISTS (
                      SELECT 1
                      FROM "financial_transactions" AS related
                      WHERE related."project_account_id" = project_account."id"
                        AND COALESCE(related."destination_account_id", related."source_account_id") IS NOT NULL
                  )
                  AND (
                      SELECT COUNT(*)
                      FROM "financial_accounts" AS candidate
                      WHERE candidate."currency" = project_account."currency"
                  ) > 1
              )
          )
    ) THEN
        RAISE EXCEPTION 'Cannot attribute historical project expenses to one financial account; reconcile ambiguous project expenses before migrating';
    END IF;
END $$;

WITH transaction_account AS (
    SELECT
        financial_transaction."id" AS transaction_id,
        project_account."project_id" AS project_id,
        COALESCE(
            financial_transaction."destination_account_id",
            financial_transaction."source_account_id",
            (
                SELECT MIN(COALESCE(related."destination_account_id", related."source_account_id"))
                FROM "financial_transactions" AS related
                WHERE related."project_account_id" = financial_transaction."project_account_id"
                  AND COALESCE(related."destination_account_id", related."source_account_id") IS NOT NULL
            ),
            (
                SELECT MIN(financial_account."id")
                FROM "financial_accounts" AS financial_account
                WHERE financial_account."currency" = project_account."currency"
            )
        ) AS financial_account_id,
        project_account."created_at" AS created_at,
        project_account."updated_at" AS updated_at
    FROM "financial_transactions" AS financial_transaction
    JOIN "project_accounts" AS project_account
      ON project_account."id" = financial_transaction."project_account_id"
),
funds AS (
    SELECT
        project_id,
        financial_account_id,
        MIN(created_at) AS created_at,
        MAX(updated_at) AS updated_at
    FROM transaction_account
    GROUP BY project_id, financial_account_id
)
INSERT INTO "project_funds" ("project_id", "financial_account_id", "created_at", "updated_at")
SELECT project_id, financial_account_id, created_at, updated_at
FROM funds;

WITH transaction_account AS (
    SELECT
        financial_transaction."id" AS transaction_id,
        project_account."project_id" AS project_id,
        COALESCE(
            financial_transaction."destination_account_id",
            financial_transaction."source_account_id",
            (
                SELECT MIN(COALESCE(related."destination_account_id", related."source_account_id"))
                FROM "financial_transactions" AS related
                WHERE related."project_account_id" = financial_transaction."project_account_id"
                  AND COALESCE(related."destination_account_id", related."source_account_id") IS NOT NULL
            ),
            (
                SELECT MIN(financial_account."id")
                FROM "financial_accounts" AS financial_account
                WHERE financial_account."currency" = project_account."currency"
            )
        ) AS financial_account_id
    FROM "financial_transactions" AS financial_transaction
    JOIN "project_accounts" AS project_account
      ON project_account."id" = financial_transaction."project_account_id"
)
UPDATE "financial_transactions" AS financial_transaction
SET
    "project_fund_id" = project_fund."id",
    "source_account_id" = CASE
        WHEN financial_transaction."transaction_type" = 'PROJECT_EXPENSE'
         AND financial_transaction."source_account_id" IS NULL
        THEN project_fund."financial_account_id"
        ELSE financial_transaction."source_account_id"
    END
FROM transaction_account
JOIN "project_funds" AS project_fund
  ON project_fund."project_id" = transaction_account.project_id
 AND project_fund."financial_account_id" = transaction_account.financial_account_id
WHERE financial_transaction."id" = transaction_account.transaction_id;

UPDATE "project_expenses" AS project_expense
SET "project_fund_id" = financial_transaction."project_fund_id"
FROM "financial_transactions" AS financial_transaction
WHERE financial_transaction."project_expense_id" = project_expense."id";

DO $$
BEGIN
    IF EXISTS (
        SELECT 1 FROM "financial_transactions"
        WHERE "project_account_id" IS NOT NULL AND "project_fund_id" IS NULL
    ) OR EXISTS (
        SELECT 1 FROM "project_expenses"
        WHERE "project_fund_id" IS NULL
    ) THEN
        RAISE EXCEPTION 'Cannot migrate project history: one or more ledger or expense records could not be linked to a project fund';
    END IF;
END $$;

ALTER TABLE "project_funds"
ADD CONSTRAINT "project_funds_project_id_fkey"
FOREIGN KEY ("project_id") REFERENCES "projects"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "project_funds"
ADD CONSTRAINT "project_funds_financial_account_id_fkey"
FOREIGN KEY ("financial_account_id") REFERENCES "financial_accounts"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE UNIQUE INDEX "project_funds_project_id_financial_account_id_key"
ON "project_funds"("project_id", "financial_account_id");
CREATE INDEX "project_funds_financial_account_id_idx" ON "project_funds"("financial_account_id");

ALTER TABLE "financial_transactions"
ADD CONSTRAINT "financial_transactions_project_fund_id_fkey"
FOREIGN KEY ("project_fund_id") REFERENCES "project_funds"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
CREATE INDEX "financial_transactions_project_fund_id_idx" ON "financial_transactions"("project_fund_id");

ALTER TABLE "project_expenses"
ALTER COLUMN "project_fund_id" SET NOT NULL;
ALTER TABLE "project_expenses"
ADD CONSTRAINT "project_expenses_project_fund_id_fkey"
FOREIGN KEY ("project_fund_id") REFERENCES "project_funds"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
CREATE INDEX "project_expenses_project_fund_id_idx" ON "project_expenses"("project_fund_id");

ALTER TABLE "financial_transactions" DROP CONSTRAINT "financial_transactions_project_account_id_fkey";
DROP INDEX "financial_transactions_project_account_id_idx";
ALTER TABLE "financial_transactions" DROP COLUMN "project_account_id";
ALTER TABLE "financial_transactions" DROP CONSTRAINT "financial_transactions_project_id_fkey";
DROP INDEX "financial_transactions_project_id_idx";
ALTER TABLE "financial_transactions" DROP COLUMN "project_id";
DROP TABLE "project_accounts";

ALTER TABLE "financial_accounts"
DROP COLUMN "balance",
DROP COLUMN "total_received",
DROP COLUMN "total_spent";

ALTER TABLE "financial_accounts"
ALTER COLUMN "currency" TYPE VARCHAR(3);
ALTER TABLE "financial_transactions"
ALTER COLUMN "currency" TYPE VARCHAR(3);
ALTER TABLE "donor_accounts"
ALTER COLUMN "currency" TYPE VARCHAR(3);

ALTER TABLE "financial_accounts"
ADD CONSTRAINT "financial_accounts_currency_check" CHECK ("currency" IN ('ILS', 'USD', 'JOD'));
ALTER TABLE "financial_transactions"
ADD CONSTRAINT "financial_transactions_currency_check" CHECK ("currency" IN ('ILS', 'USD', 'JOD'));
ALTER TABLE "donor_accounts"
ADD CONSTRAINT "donor_accounts_currency_check" CHECK ("currency" IN ('ILS', 'USD', 'JOD'));
