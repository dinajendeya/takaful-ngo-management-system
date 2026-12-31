DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "audit_logs" AS audit
    WHERE audit."entity_type"::text = 'DISTRIBUTION'
      AND (
        (
          EXISTS (
            SELECT 1
            FROM "family_received_monetaries" AS received
            WHERE received."distribution_id" = audit."entity_id"
          )
          OR COALESCE(audit."old_values" #> '{distribution,receivedMonetaries}', audit."new_values" #> '{distribution,receivedMonetaries}') IS NOT NULL
          OR COALESCE(audit."old_values" ? 'receivedMonetaries', false)
          OR COALESCE(audit."new_values" ? 'receivedMonetaries', false)
        )
        =
        (
          EXISTS (
            SELECT 1
            FROM "family_received_parcels" AS received
            WHERE received."distribution_id" = audit."entity_id"
          )
          OR COALESCE(audit."old_values" #> '{distribution,receivedParcels}', audit."new_values" #> '{distribution,receivedParcels}') IS NOT NULL
          OR COALESCE(audit."old_values" ? 'receivedParcels', false)
          OR COALESCE(audit."new_values" ? 'receivedParcels', false)
        )
      )
  ) THEN
    RAISE EXCEPTION 'Cannot safely classify one or more legacy DISTRIBUTION audit rows as monetary or parcel distributions';
  END IF;
END $$;

ALTER TYPE "AuditEntityType" RENAME TO "AuditEntityType_old";

CREATE TYPE "AuditEntityType" AS ENUM (
  'USER',
  'BRANCH',
  'FAMILY',
  'FAMILY_MEMBER',
  'FAMILY_REQUEST',
  'CATEGORY',
  'ITEM',
  'INVENTORY',
  'INVENTORY_TRANSACTION',
  'PARCEL',
  'PROJECT',
  'PROJECT_PARCEL_AID',
  'PROJECT_MONETARY_AID',
  'MONETARY_DONATION',
  'PARCEL_DONATION',
  'ITEM_DONATION',
  'MONETARY_DISTRIBUTION',
  'PARCEL_DISTRIBUTION',
  'DONOR',
  'DONOR_ACCOUNT',
  'DONATION',
  'FINANCIAL_ACCOUNT',
  'EXPENSE_CATEGORY',
  'FINANCIAL_TRANSACTION',
  'SALARY',
  'EXPENSE',
  'PROJECT_EXPENSE',
  'VOLUNTEER',
  'VOLUNTEER_ASSIGNMENT'
);

ALTER TABLE "audit_logs"
  ADD COLUMN "branch_id" BIGINT,
  ADD COLUMN "project_id" BIGINT,
  ADD COLUMN "entity_type_new" "AuditEntityType";

UPDATE "audit_logs" AS audit
SET "entity_type_new" = CASE audit."entity_type"::text
  WHEN 'PROJECT_PARCEL' THEN 'PROJECT_PARCEL_AID'::"AuditEntityType"
  WHEN 'DISTRIBUTION' THEN CASE
    WHEN
      EXISTS (
        SELECT 1
        FROM "family_received_monetaries" AS received
        WHERE received."distribution_id" = audit."entity_id"
      )
      OR COALESCE(audit."old_values" #> '{distribution,receivedMonetaries}', audit."new_values" #> '{distribution,receivedMonetaries}') IS NOT NULL
      OR COALESCE(audit."old_values" ? 'receivedMonetaries', false)
      OR COALESCE(audit."new_values" ? 'receivedMonetaries', false)
    THEN 'MONETARY_DISTRIBUTION'::"AuditEntityType"
    ELSE 'PARCEL_DISTRIBUTION'::"AuditEntityType"
  END
  ELSE audit."entity_type"::text::"AuditEntityType"
END;

ALTER TABLE "audit_logs"
  ALTER COLUMN "entity_type_new" SET NOT NULL,
  DROP COLUMN "entity_type";

ALTER TABLE "audit_logs"
  RENAME COLUMN "entity_type_new" TO "entity_type";

DROP TYPE "AuditEntityType_old";

CREATE INDEX "audit_logs_branch_id_idx" ON "audit_logs"("branch_id");
CREATE INDEX "audit_logs_project_id_idx" ON "audit_logs"("project_id");
CREATE INDEX "audit_logs_entity_type_entity_id_idx" ON "audit_logs"("entity_type", "entity_id");

ALTER TABLE "audit_logs"
  ADD CONSTRAINT "audit_logs_branch_id_fkey"
  FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "audit_logs"
  ADD CONSTRAINT "audit_logs_project_id_fkey"
  FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE SET NULL ON UPDATE CASCADE;
