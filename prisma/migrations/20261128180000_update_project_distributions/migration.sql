ALTER TABLE "project_parcels"
ADD COLUMN "beneficiaries_count" INTEGER NOT NULL DEFAULT 0;

CREATE TABLE "family_received_parcels" (
    "id" BIGSERIAL NOT NULL,
    "distribution_id" BIGINT NOT NULL,
    "family_id" BIGINT NOT NULL,
    "parcel_template_id" BIGINT NOT NULL,

    CONSTRAINT "family_received_parcels_pkey" PRIMARY KEY ("id")
);

INSERT INTO "family_received_parcels" ("distribution_id", "family_id", "parcel_template_id")
SELECT "id", "family_id", "parcel_template_id"
FROM "distributions";

UPDATE "project_parcels" AS project_parcel
SET "beneficiaries_count" = receipt_counts.receipt_count
FROM (
    SELECT distribution."project_id", received_parcel."parcel_template_id", COUNT(*)::INTEGER AS receipt_count
    FROM "family_received_parcels" AS received_parcel
    JOIN "distributions" AS distribution
      ON distribution."id" = received_parcel."distribution_id"
    GROUP BY distribution."project_id", received_parcel."parcel_template_id"
) AS receipt_counts
WHERE project_parcel."project_id" = receipt_counts."project_id"
  AND project_parcel."parcel_template_id" = receipt_counts."parcel_template_id";

CREATE INDEX "family_received_parcels_distribution_id_idx" ON "family_received_parcels"("distribution_id");
CREATE INDEX "family_received_parcels_family_id_idx" ON "family_received_parcels"("family_id");
CREATE INDEX "family_received_parcels_parcel_template_id_idx" ON "family_received_parcels"("parcel_template_id");

ALTER TABLE "family_received_parcels"
ADD CONSTRAINT "family_received_parcels_distribution_id_fkey"
FOREIGN KEY ("distribution_id") REFERENCES "distributions"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "family_received_parcels"
ADD CONSTRAINT "family_received_parcels_family_id_fkey"
FOREIGN KEY ("family_id") REFERENCES "families"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "family_received_parcels"
ADD CONSTRAINT "family_received_parcels_parcel_template_id_fkey"
FOREIGN KEY ("parcel_template_id") REFERENCES "parcel_templates"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "distributions"
DROP CONSTRAINT "distributions_family_id_fkey",
DROP CONSTRAINT "distributions_parcel_template_id_fkey";

DROP INDEX "distributions_family_id_project_id_key";
DROP INDEX "distributions_parcel_template_id_idx";

ALTER TABLE "distributions"
DROP COLUMN "family_id",
DROP COLUMN "parcel_template_id";
