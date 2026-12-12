BEGIN;

UPDATE "projects"
SET "status" = 'ACTIVE'
WHERE "status"::text = 'PAUSED';

UPDATE "project_parcels"
SET "status" = 'ACTIVE'
WHERE "status"::text = 'PAUSED';

ALTER TABLE "projects" ALTER COLUMN "status" DROP DEFAULT;
ALTER TABLE "project_parcels" ALTER COLUMN "status" DROP DEFAULT;

ALTER TYPE "ProjectStatus" RENAME TO "ProjectStatus_old";
CREATE TYPE "ProjectStatus" AS ENUM ('DRAFT', 'ACTIVE', 'COMPLETED', 'CANCELLED');
ALTER TABLE "projects"
ALTER COLUMN "status" TYPE "ProjectStatus"
USING "status"::text::"ProjectStatus";
DROP TYPE "ProjectStatus_old";
ALTER TABLE "projects" ALTER COLUMN "status" SET DEFAULT 'DRAFT';

ALTER TYPE "ProjectParcelStatus" RENAME TO "ProjectParcelStatus_old";
CREATE TYPE "ProjectParcelStatus" AS ENUM ('PENDING', 'ACTIVE', 'COMPLETED', 'CANCELLED');
ALTER TABLE "project_parcels"
ALTER COLUMN "status" TYPE "ProjectParcelStatus"
USING "status"::text::"ProjectParcelStatus";
DROP TYPE "ProjectParcelStatus_old";
ALTER TABLE "project_parcels" ALTER COLUMN "status" SET DEFAULT 'PENDING';

COMMIT;
