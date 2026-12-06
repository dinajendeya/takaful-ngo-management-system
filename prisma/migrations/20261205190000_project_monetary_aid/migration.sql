-- AlterEnum
ALTER TYPE "AuditEntityType" ADD VALUE 'PROJECT_MONETARY_AID';

-- AlterTable
ALTER TABLE "project_expenses" ADD COLUMN     "family_received_monetary_id" BIGINT;

-- CreateTable
CREATE TABLE "project_monetary_aids" (
    "id" BIGSERIAL NOT NULL,
    "project_id" BIGINT NOT NULL,
    "project_fund_id" BIGINT NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "currency" VARCHAR(3) NOT NULL,
    "description" VARCHAR(255),

    CONSTRAINT "project_monetary_aids_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "family_received_monetaries" (
    "id" BIGSERIAL NOT NULL,
    "distribution_id" BIGINT NOT NULL,
    "family_id" BIGINT NOT NULL,
    "project_monetary_aid_id" BIGINT NOT NULL,

    CONSTRAINT "family_received_monetaries_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "project_monetary_aids_project_id_idx" ON "project_monetary_aids"("project_id");

-- CreateIndex
CREATE INDEX "project_monetary_aids_project_fund_id_idx" ON "project_monetary_aids"("project_fund_id");

-- CreateIndex
CREATE INDEX "family_received_monetaries_distribution_id_idx" ON "family_received_monetaries"("distribution_id");

-- CreateIndex
CREATE INDEX "family_received_monetaries_project_monetary_aid_id_idx" ON "family_received_monetaries"("project_monetary_aid_id");

-- CreateIndex
CREATE UNIQUE INDEX "family_received_monetaries_family_id_project_monetary_aid_i_key" ON "family_received_monetaries"("family_id", "project_monetary_aid_id");

-- CreateIndex
CREATE UNIQUE INDEX "project_expenses_family_received_monetary_id_key" ON "project_expenses"("family_received_monetary_id");

-- AddForeignKey
ALTER TABLE "project_monetary_aids" ADD CONSTRAINT "project_monetary_aids_project_id_fkey" FOREIGN KEY ("project_id") REFERENCES "projects"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_monetary_aids" ADD CONSTRAINT "project_monetary_aids_project_fund_id_fkey" FOREIGN KEY ("project_fund_id") REFERENCES "project_funds"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_received_monetaries" ADD CONSTRAINT "family_received_monetaries_distribution_id_fkey" FOREIGN KEY ("distribution_id") REFERENCES "distributions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_received_monetaries" ADD CONSTRAINT "family_received_monetaries_family_id_fkey" FOREIGN KEY ("family_id") REFERENCES "families"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "family_received_monetaries" ADD CONSTRAINT "family_received_monetaries_project_monetary_aid_id_fkey" FOREIGN KEY ("project_monetary_aid_id") REFERENCES "project_monetary_aids"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "project_expenses" ADD CONSTRAINT "project_expenses_family_received_monetary_id_fkey" FOREIGN KEY ("family_received_monetary_id") REFERENCES "family_received_monetaries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
