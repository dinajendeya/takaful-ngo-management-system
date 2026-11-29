ALTER TYPE "DonationStatus" ADD VALUE 'PARTIAL';

CREATE TYPE "DonationDetailStatus" AS ENUM ('PENDING', 'RECEIVED', 'CANCELLED');

INSERT INTO "donor_accounts" ("donor_id", "currency", "created_at", "updated_at")
SELECT DISTINCT donation."donor_id", monetary."currency", CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM "donation_monetaries" AS monetary
JOIN "donations" AS donation ON donation."id" = monetary."donation_id"
ON CONFLICT ("donor_id", "currency") DO NOTHING;

UPDATE "donation_monetaries" AS monetary
SET "donor_account_id" = account."id"
FROM "donations" AS donation
JOIN "donor_accounts" AS account
  ON account."donor_id" = donation."donor_id"
WHERE monetary."donation_id" = donation."id"
  AND account."currency" = monetary."currency";

DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM "donation_monetaries"
        WHERE "donor_account_id" IS NULL
    ) THEN
        RAISE EXCEPTION 'Cannot link all monetary donations to donor accounts';
    END IF;
END $$;

ALTER TABLE "donation_monetaries"
ALTER COLUMN "donor_account_id" SET NOT NULL,
DROP COLUMN "currency",
ADD COLUMN "status" "DonationDetailStatus" NOT NULL DEFAULT 'PENDING';

ALTER TABLE "donation_monetaries"
DROP CONSTRAINT "donation_monetaries_donor_account_id_fkey",
ADD CONSTRAINT "donation_monetaries_donor_account_id_fkey"
FOREIGN KEY ("donor_account_id") REFERENCES "donor_accounts"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "donation_items"
ADD COLUMN "status" "DonationDetailStatus" NOT NULL DEFAULT 'PENDING';

ALTER TABLE "donation_parcels"
ADD COLUMN "status" "DonationDetailStatus" NOT NULL DEFAULT 'PENDING';

UPDATE "donation_monetaries" AS monetary
SET "status" = CASE donation."status"
    WHEN 'RECEIVED' THEN 'RECEIVED'::"DonationDetailStatus"
    WHEN 'CANCELLED' THEN 'CANCELLED'::"DonationDetailStatus"
    ELSE 'PENDING'::"DonationDetailStatus"
END
FROM "donations" AS donation
WHERE monetary."donation_id" = donation."id";

UPDATE "donation_items" AS item
SET "status" = CASE donation."status"
    WHEN 'RECEIVED' THEN 'RECEIVED'::"DonationDetailStatus"
    WHEN 'CANCELLED' THEN 'CANCELLED'::"DonationDetailStatus"
    ELSE 'PENDING'::"DonationDetailStatus"
END
FROM "donations" AS donation
WHERE item."donation_id" = donation."id";

UPDATE "donation_parcels" AS parcel
SET "status" = CASE donation."status"
    WHEN 'RECEIVED' THEN 'RECEIVED'::"DonationDetailStatus"
    WHEN 'CANCELLED' THEN 'CANCELLED'::"DonationDetailStatus"
    ELSE 'PENDING'::"DonationDetailStatus"
END
FROM "donations" AS donation
WHERE parcel."donation_id" = donation."id";

UPDATE "donor_accounts" AS account
SET
    "total_donated" = legacy_totals."total_donated",
    "donation_count" = legacy_totals."donation_count",
    "first_donation_at" = legacy_totals."first_donation_at",
    "last_donation_at" = legacy_totals."last_donation_at"
FROM (
    SELECT
        monetary."donor_account_id",
        SUM(ft."amount") AS "total_donated",
        COUNT(*)::INTEGER AS "donation_count",
        MIN(ft."created_at") AS "first_donation_at",
        MAX(ft."created_at") AS "last_donation_at"
    FROM "financial_transactions" AS ft
    JOIN "donation_monetaries" AS monetary
      ON monetary."donation_id" = ft."donation_id"
    WHERE ft."transaction_type" = 'DONATION'
    GROUP BY monetary."donor_account_id"
) AS legacy_totals
WHERE account."id" = legacy_totals."donor_account_id";
