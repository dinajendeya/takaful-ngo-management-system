DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM "financial_accounts"
        GROUP BY "name", "currency"
        HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION 'Cannot enforce unique financial account name/currency pairs: resolve existing duplicates first';
    END IF;
END $$;

CREATE UNIQUE INDEX "financial_accounts_name_currency_key"
ON "financial_accounts"("name", "currency");
