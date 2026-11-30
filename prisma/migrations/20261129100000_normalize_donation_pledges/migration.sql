DO $$
BEGIN
    IF EXISTS (
        SELECT 1
        FROM "donations"
        WHERE ("amount" IS NULL) <> ("currency" IS NULL)
    ) THEN
        RAISE EXCEPTION 'Cannot migrate donations with only one of amount or currency set';
    END IF;
END $$;

CREATE TABLE "donation_monetaries" (
    "donation_id" BIGINT NOT NULL,
    "amount" DECIMAL(15,2) NOT NULL,
    "currency" VARCHAR(10) NOT NULL,

    CONSTRAINT "donation_monetaries_pkey" PRIMARY KEY ("donation_id")
);

CREATE TABLE "donation_items" (
    "donation_id" BIGINT NOT NULL,
    "item_id" BIGINT NOT NULL,
    "quantity" DECIMAL(12,3) NOT NULL,

    CONSTRAINT "donation_items_pkey" PRIMARY KEY ("donation_id", "item_id")
);

CREATE TABLE "donation_parcels" (
    "donation_id" BIGINT NOT NULL,
    "parcel_template_id" BIGINT NOT NULL,
    "quantity" INTEGER NOT NULL,

    CONSTRAINT "donation_parcels_pkey" PRIMARY KEY ("donation_id", "parcel_template_id")
);

INSERT INTO "donation_monetaries" ("donation_id", "amount", "currency")
SELECT "id", "amount", "currency"
FROM "donations"
WHERE "amount" IS NOT NULL AND "currency" IS NOT NULL;

CREATE INDEX "donation_items_item_id_idx" ON "donation_items"("item_id");
CREATE INDEX "donation_parcels_parcel_template_id_idx" ON "donation_parcels"("parcel_template_id");

ALTER TABLE "donation_monetaries"
ADD CONSTRAINT "donation_monetaries_donation_id_fkey"
FOREIGN KEY ("donation_id") REFERENCES "donations"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "donation_items"
ADD CONSTRAINT "donation_items_donation_id_fkey"
FOREIGN KEY ("donation_id") REFERENCES "donations"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "donation_items"
ADD CONSTRAINT "donation_items_item_id_fkey"
FOREIGN KEY ("item_id") REFERENCES "items"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "donation_parcels"
ADD CONSTRAINT "donation_parcels_donation_id_fkey"
FOREIGN KEY ("donation_id") REFERENCES "donations"("id")
ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "donation_parcels"
ADD CONSTRAINT "donation_parcels_parcel_template_id_fkey"
FOREIGN KEY ("parcel_template_id") REFERENCES "parcel_templates"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "donations"
DROP COLUMN "amount",
DROP COLUMN "currency";
