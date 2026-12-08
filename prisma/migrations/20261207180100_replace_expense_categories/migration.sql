CREATE TABLE "expenses" (
    "id" BIGSERIAL NOT NULL,
    "category" "ExpenseCategoryEnum" NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "financial_account_id" BIGINT NOT NULL,
    "created_by" BIGINT NOT NULL,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "description" TEXT,

    CONSTRAINT "expenses_pkey" PRIMARY KEY ("id")
);

ALTER TABLE "financial_transactions"
DROP CONSTRAINT "financial_transactions_expense_category_id_fkey";

INSERT INTO "expenses" (
    "id",
    "category",
    "amount",
    "financial_account_id",
    "created_by",
    "created_at",
    "description"
)
SELECT
    transaction."id",
    CASE upper(trim(category."name"))
        WHEN 'RENT' THEN 'RENT'::"ExpenseCategoryEnum"
        WHEN 'UTILITIES' THEN 'UTILITIES'::"ExpenseCategoryEnum"
        WHEN 'FUEL' THEN 'FUEL'::"ExpenseCategoryEnum"
        WHEN 'MAINTENANCE' THEN 'MAINTENANCE'::"ExpenseCategoryEnum"
        WHEN 'SALARIES' THEN 'SALARIES'::"ExpenseCategoryEnum"
        WHEN 'TRANSPORT' THEN 'TRANSPORT'::"ExpenseCategoryEnum"
        WHEN 'OFFICE_SUPPLIES' THEN 'OFFICE_SUPPLIES'::"ExpenseCategoryEnum"
        WHEN 'TRAINING' THEN 'TRAINING'::"ExpenseCategoryEnum"
        ELSE 'OTHER'::"ExpenseCategoryEnum"
    END,
    transaction."amount",
    transaction."source_account_id",
    transaction."created_by",
    transaction."created_at",
    CASE
        WHEN upper(trim(category."name")) IN (
            'RENT', 'UTILITIES', 'FUEL', 'MAINTENANCE', 'SALARIES',
            'TRANSPORT', 'OFFICE_SUPPLIES', 'TRAINING'
        ) THEN transaction."notes"
        ELSE coalesce(nullif(trim(transaction."notes"), ''), category."name")
    END
FROM "financial_transactions" AS transaction
JOIN "expense_categories" AS category
  ON category."id" = transaction."expense_category_id"
WHERE transaction."transaction_type" = 'EXPENSE'
  AND transaction."source_account_id" IS NOT NULL;

UPDATE "financial_transactions" AS transaction
SET "expense_category_id" = CASE
    WHEN transaction."transaction_type" = 'EXPENSE'
      AND transaction."source_account_id" IS NOT NULL
      AND EXISTS (SELECT 1 FROM "expenses" WHERE "expenses"."id" = transaction."id")
    THEN transaction."id"
    ELSE NULL
END
WHERE transaction."expense_category_id" IS NOT NULL;

DROP TABLE "expense_categories";

ALTER TABLE "expenses"
ADD CONSTRAINT "expenses_financial_account_id_fkey"
FOREIGN KEY ("financial_account_id") REFERENCES "financial_accounts"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "expenses"
ADD CONSTRAINT "expenses_created_by_fkey"
FOREIGN KEY ("created_by") REFERENCES "users"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "financial_transactions"
ADD CONSTRAINT "financial_transactions_expense_category_id_fkey"
FOREIGN KEY ("expense_category_id") REFERENCES "expenses"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE UNIQUE INDEX "financial_transactions_expense_category_id_key"
ON "financial_transactions"("expense_category_id");

CREATE INDEX "expenses_category_idx" ON "expenses"("category");
CREATE INDEX "expenses_financial_account_id_idx" ON "expenses"("financial_account_id");
CREATE INDEX "expenses_created_by_idx" ON "expenses"("created_by");
CREATE INDEX "expenses_created_at_idx" ON "expenses"("created_at");

SELECT setval(
    pg_get_serial_sequence('"expenses"', 'id'),
    coalesce((SELECT max("id") FROM "expenses"), 1),
    EXISTS (SELECT 1 FROM "expenses")
);
