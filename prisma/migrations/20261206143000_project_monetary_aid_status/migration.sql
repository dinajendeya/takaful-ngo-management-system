CREATE TYPE "ProjectMonetaryAidStatus" AS ENUM ('ACTIVE', 'CANCELLED');

ALTER TABLE "project_monetary_aids"
ADD COLUMN "status" "ProjectMonetaryAidStatus" NOT NULL DEFAULT 'ACTIVE';
