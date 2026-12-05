DELETE FROM "family_received_parcels";

ALTER TABLE "project_parcels"
ADD COLUMN "id" BIGSERIAL;

ALTER TABLE "project_parcels"
DROP CONSTRAINT "project_parcels_pkey",
ADD CONSTRAINT "project_parcels_pkey" PRIMARY KEY ("id");

CREATE UNIQUE INDEX "project_parcels_project_id_parcel_template_id_key"
ON "project_parcels"("project_id", "parcel_template_id");

CREATE TABLE "project_parcel_allocations" (
    "id" BIGSERIAL NOT NULL,
    "project_parcel_id" BIGINT NOT NULL,
    "inventory_id" BIGINT NOT NULL,
    "available_quantity" INTEGER NOT NULL DEFAULT 0,
    "beneficiaries_count" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "project_parcel_allocations_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "project_parcel_allocations_project_parcel_id_inventory_id_key"
ON "project_parcel_allocations"("project_parcel_id", "inventory_id");

CREATE INDEX "project_parcel_allocations_inventory_id_idx"
ON "project_parcel_allocations"("inventory_id");

ALTER TABLE "project_parcel_allocations"
ADD CONSTRAINT "project_parcel_allocations_project_parcel_id_fkey"
FOREIGN KEY ("project_parcel_id") REFERENCES "project_parcels"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "project_parcel_allocations"
ADD CONSTRAINT "project_parcel_allocations_inventory_id_fkey"
FOREIGN KEY ("inventory_id") REFERENCES "inventories"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "family_received_parcels"
DROP CONSTRAINT "family_received_parcels_parcel_template_id_fkey";

--DROP INDEX "family_received_parcels_distribution_id_family_id_parcel_template_id_key";
DROP INDEX "family_received_parcels_parcel_template_id_idx";

ALTER TABLE "family_received_parcels"
DROP COLUMN "parcel_template_id",
ADD COLUMN "project_parcel_allocation_id" BIGINT NOT NULL;

CREATE UNIQUE INDEX "family_received_parcels_distribution_id_family_id_project_parcel_allocation_id_key"
ON "family_received_parcels"("distribution_id", "family_id", "project_parcel_allocation_id");

CREATE INDEX "family_received_parcels_project_parcel_allocation_id_idx"
ON "family_received_parcels"("project_parcel_allocation_id");

ALTER TABLE "family_received_parcels"
ADD CONSTRAINT "family_received_parcels_project_parcel_allocation_id_fkey"
FOREIGN KEY ("project_parcel_allocation_id") REFERENCES "project_parcel_allocations"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "project_parcels"
DROP COLUMN "available_quantity",
DROP COLUMN "beneficiaries_count";

UPDATE "project_parcels"
SET "status" = CASE
    WHEN "status" = 'CANCELLED' THEN 'CANCELLED'::"ProjectParcelStatus"
    ELSE 'PENDING'::"ProjectParcelStatus"
END;
