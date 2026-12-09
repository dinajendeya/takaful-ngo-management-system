ALTER TABLE "project_monetary_aids"
    ALTER COLUMN "project_fund_id" DROP NOT NULL,
    ALTER COLUMN "currency" DROP NOT NULL;

ALTER TABLE "project_monetary_aids"
    ADD CONSTRAINT "project_monetary_aids_currency_check"
    CHECK ("currency" IS NULL OR "currency" IN ('JOD', 'USD', 'ILS'));
