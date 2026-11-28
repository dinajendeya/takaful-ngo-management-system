DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_type
        WHERE typname = 'InventoryTransactionType'
    ) THEN
        CREATE TYPE "InventoryTransactionType" AS ENUM (
            'DONATION',
            'TRANSFER',
            'PROJECT_ALLOCATION',
            'ADJUSTMENT'
        );
    END IF;
END $$;

CREATE TABLE "inventory_transactions" (
    "id" BIGSERIAL NOT NULL,
    "transaction_type" "InventoryTransactionType" NOT NULL,
    "donation_id" BIGINT,
    "source_inventory_id" BIGINT,
    "destination_inventory_id" BIGINT,
    "project_id" BIGINT,
    "notes" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "created_by" BIGINT NOT NULL,

    CONSTRAINT "inventory_transactions_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "inventory_transaction_items" (
    "transaction_id" BIGINT NOT NULL,
    "item_id" BIGINT NOT NULL,
    "quantity" DECIMAL(12,3) NOT NULL,

    CONSTRAINT "inventory_transaction_items_pkey" PRIMARY KEY ("transaction_id", "item_id")
);

CREATE TABLE "inventory_transaction_parcels" (
    "transaction_id" BIGINT NOT NULL,
    "parcel_template_id" BIGINT NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "inventory_transaction_parcels_pkey" PRIMARY KEY ("transaction_id", "parcel_template_id")
);

CREATE INDEX "inventory_transactions_donation_id_idx" ON "inventory_transactions"("donation_id");
CREATE INDEX "inventory_transactions_project_id_idx" ON "inventory_transactions"("project_id");
CREATE INDEX "inventory_transactions_source_inventory_id_idx" ON "inventory_transactions"("source_inventory_id");
CREATE INDEX "inventory_transactions_destination_inventory_id_idx" ON "inventory_transactions"("destination_inventory_id");
CREATE INDEX "inventory_transaction_items_item_id_idx" ON "inventory_transaction_items"("item_id");
CREATE INDEX "inventory_transaction_parcels_parcel_template_id_idx" ON "inventory_transaction_parcels"("parcel_template_id");

ALTER TABLE "inventory_transactions"
ADD CONSTRAINT "inventory_transactions_donation_id_fkey"
FOREIGN KEY ("donation_id") REFERENCES "donations"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "inventory_transactions"
ADD CONSTRAINT "inventory_transactions_project_id_fkey"
FOREIGN KEY ("project_id") REFERENCES "projects"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "inventory_transactions"
ADD CONSTRAINT "inventory_transactions_source_inventory_id_fkey"
FOREIGN KEY ("source_inventory_id") REFERENCES "inventories"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "inventory_transactions"
ADD CONSTRAINT "inventory_transactions_destination_inventory_id_fkey"
FOREIGN KEY ("destination_inventory_id") REFERENCES "inventories"("id")
ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "inventory_transactions"
ADD CONSTRAINT "inventory_transactions_created_by_fkey"
FOREIGN KEY ("created_by") REFERENCES "users"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "inventory_transaction_items"
ADD CONSTRAINT "inventory_transaction_items_transaction_id_fkey"
FOREIGN KEY ("transaction_id") REFERENCES "inventory_transactions"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "inventory_transaction_items"
ADD CONSTRAINT "inventory_transaction_items_item_id_fkey"
FOREIGN KEY ("item_id") REFERENCES "items"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "inventory_transaction_parcels"
ADD CONSTRAINT "inventory_transaction_parcels_transaction_id_fkey"
FOREIGN KEY ("transaction_id") REFERENCES "inventory_transactions"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "inventory_transaction_parcels"
ADD CONSTRAINT "inventory_transaction_parcels_parcel_template_id_fkey"
FOREIGN KEY ("parcel_template_id") REFERENCES "parcel_templates"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;
