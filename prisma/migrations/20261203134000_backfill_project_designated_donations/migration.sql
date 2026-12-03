UPDATE "financial_transactions"
SET "transaction_type" = 'PROJECT_DESIGNATED_DONATION'
WHERE "transaction_type" = 'DONATION'
  AND "project_fund_id" IS NOT NULL;
