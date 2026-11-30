CREATE TYPE "ProjectParcelStatus" AS ENUM ('PENDING', 'ACTIVE', 'PAUSED', 'COMPLETED');

ALTER TABLE "project_parcels"
ADD COLUMN "allocated_quantity" INTEGER NOT NULL DEFAULT 0,
ADD COLUMN "status" "ProjectParcelStatus" NOT NULL DEFAULT 'PENDING';

UPDATE "project_parcels"
SET "allocated_quantity" = "available_quantity" + "beneficiaries_count";

UPDATE "project_parcels"
SET "status" = CASE
    WHEN "beneficiaries_count" >= "target_quantity" THEN 'COMPLETED'
    WHEN "available_quantity" > 0 THEN 'ACTIVE'
    WHEN "allocated_quantity" > 0 THEN 'PAUSED'
    ELSE 'PENDING'
END::"ProjectParcelStatus";
