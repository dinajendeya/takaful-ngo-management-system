WITH pledge_statuses AS (
  SELECT "donation_id", "status"::text AS "status"
  FROM "donation_monetaries"
  UNION ALL
  SELECT "donation_id", "status"::text AS "status"
  FROM "donation_items"
  UNION ALL
  SELECT "donation_id", "status"::text AS "status"
  FROM "donation_parcels"
),
aggregate_statuses AS (
  SELECT
    donation."id",
    COUNT(pledge."status") AS total_count,
    COUNT(*) FILTER (WHERE pledge."status" = 'PENDING') AS pending_count,
    COUNT(*) FILTER (WHERE pledge."status" = 'CANCELLED') AS cancelled_count
  FROM "donations" AS donation
  LEFT JOIN pledge_statuses AS pledge
    ON pledge."donation_id" = donation."id"
  GROUP BY donation."id"
)
UPDATE "donations" AS donation
SET "status" = CASE
  WHEN aggregate_statuses.total_count = 0
    OR aggregate_statuses.pending_count = aggregate_statuses.total_count
    THEN 'PENDING'::"DonationStatus"
  WHEN aggregate_statuses.cancelled_count = aggregate_statuses.total_count
    THEN 'CANCELLED'::"DonationStatus"
  WHEN aggregate_statuses.pending_count > 0
    THEN 'PARTIAL'::"DonationStatus"
  ELSE 'RECEIVED'::"DonationStatus"
END
FROM aggregate_statuses
WHERE donation."id" = aggregate_statuses."id";

CREATE TYPE "DonationStatus_new" AS ENUM ('PENDING', 'PARTIAL', 'COMPLETED', 'CANCELLED');

ALTER TABLE "donations"
  ALTER COLUMN "status" DROP DEFAULT;

ALTER TABLE "donations"
  ALTER COLUMN "status" TYPE "DonationStatus_new"
  USING (
    CASE "status"::text
      WHEN 'RECEIVED' THEN 'COMPLETED'
      WHEN 'CANCELLED' THEN 'CANCELLED'
      ELSE "status"::text
    END
  )::"DonationStatus_new";

DROP TYPE "DonationStatus";

ALTER TYPE "DonationStatus_new" RENAME TO "DonationStatus";

ALTER TABLE "donations"
  ALTER COLUMN "status" SET DEFAULT 'PENDING'::"DonationStatus";
