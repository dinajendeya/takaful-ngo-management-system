CREATE TYPE "DonorAccountStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'CLOSED');

CREATE TABLE "donor_accounts" (
    "id" BIGSERIAL NOT NULL,
    "donor_id" BIGINT NOT NULL,
    "total_donated" DECIMAL(15,2) NOT NULL DEFAULT 0,
    "currency" VARCHAR(10) NOT NULL DEFAULT 'USD',
    "last_donation_at" TIMESTAMP(3),
    "first_donation_at" TIMESTAMP(3),
    "donation_count" INTEGER NOT NULL DEFAULT 0,
    "status" "DonorAccountStatus" NOT NULL DEFAULT 'ACTIVE',
    "suspended_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "donor_accounts_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "donor_accounts_donor_id_idx" ON "donor_accounts"("donor_id");

ALTER TABLE "donor_accounts"
ADD CONSTRAINT "donor_accounts_donor_id_fkey"
FOREIGN KEY ("donor_id") REFERENCES "donors"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
