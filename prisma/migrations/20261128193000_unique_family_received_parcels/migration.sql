WITH duplicate_receipts AS (
    SELECT "id",
           ROW_NUMBER() OVER (
               PARTITION BY "distribution_id", "family_id", "parcel_template_id"
               ORDER BY "id"
           ) AS duplicate_number
    FROM "family_received_parcels"
)
DELETE FROM "family_received_parcels"
WHERE "id" IN (
    SELECT "id"
    FROM duplicate_receipts
    WHERE duplicate_number > 1
);

CREATE UNIQUE INDEX "family_received_parcels_distribution_id_family_id_parcel_template_id_key"
ON "family_received_parcels"("distribution_id", "family_id", "parcel_template_id");
