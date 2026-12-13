BEGIN;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM "categories"
    WHERE "name"::text IN ('MONETARY', 'COURSE')
  ) THEN
    RAISE EXCEPTION
      'Cannot replace the category enum while categories use legacy MONETARY or COURSE values; reclassify those rows first.';
  END IF;
END $$;

CREATE TYPE "category_new" AS ENUM (
  'FOOD',
  'CLOTHING',
  'CLEANING',
  'BLANKETS',
  'SHELTER',
  'SCHOOL',
  'ELECTRONICS',
  'MEDICAL',
  'HOUSING_APPLIANCE'
);

ALTER TABLE "categories"
  ALTER COLUMN "name" TYPE "category_new"
  USING ("name"::text::"category_new");

DROP TYPE "category";

ALTER TYPE "category_new" RENAME TO "category";

COMMIT;
