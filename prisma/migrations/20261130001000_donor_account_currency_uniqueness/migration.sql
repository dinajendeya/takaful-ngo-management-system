DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM "donor_accounts"
        GROUP BY "donor_id", "currency"
        HAVING COUNT(*) > 1
    ) THEN
        RAISE EXCEPTION 'Cannot add donor account currency uniqueness while duplicate donor currencies exist';
    END IF;
END $$;

ALTER TABLE "donor_accounts"
ALTER COLUMN "currency" DROP DEFAULT;

ALTER TABLE "donor_accounts"
RENAME COLUMN "suspended_reason" TO "flagged_reason";

CREATE UNIQUE INDEX "donor_accounts_donor_id_currency_key"
ON "donor_accounts"("donor_id", "currency");

ALTER TABLE "donation_monetaries"
ADD COLUMN "donor_account_id" BIGINT;

CREATE INDEX "donation_monetaries_donor_account_id_idx"
ON "donation_monetaries"("donor_account_id");

ALTER TABLE "donation_monetaries"
ADD CONSTRAINT "donation_monetaries_donor_account_id_fkey"
FOREIGN KEY ("donor_account_id") REFERENCES "donor_accounts"("id")
ON DELETE SET NULL ON UPDATE CASCADE;
