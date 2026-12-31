DO $$
DECLARE
  unapproved_names TEXT;
BEGIN
  SELECT string_agg(template."name", ', ')
  INTO unapproved_names
  FROM "parcel_templates" AS template
  WHERE NOT EXISTS (
    SELECT 1
    FROM (
      VALUES
        ('Family Food Parcel - Staples'),
        ('Orphan Family Food Parcel'),
        ('Ramadan Food Basket 2026'),
        ('Ramadan Hot Meal Kit'),
        ('Emergency Family Shelter Kit'),
        ('Shelter Repair Materials Kit'),
        ('Winter Comfort Kit (Mattresses)'),
        ('Winter Clothing - Young Children'),
        ('Winter Clothing - Children'),
        ('Winter Clothing - Teen and Adult'),
        ('Orphan Winter Clothing Kit'),
        ('Orphan Clothes'),
        ('Winter Clothing - Children Ages 5-7'),
        ('Winter Clothing - Children Under 10'),
        ('Winter Clothing - Children Under 12'),
        ('Winter Warmth Kit (Blankets)'),
        ('School Kit - Elementary'),
        ('School Kit - Secondary'),
        ('Orphan School Aid'),
        ('Family Hygiene and Cleaning Kit'),
        ('Basic Household Kit'),
        ('Basic Family First Aid Kit'),
        ('Dermatology Care Kit'),
        ('Chronic Disease Medical Kit'),
        ('Solar Lighting Kit'),
        ('Student Power Bank Support Kit'),
        ('Baby Supplies Parcel'),
        ('Water-Sanitation Supplies Parcel')
    ) AS approved("template_name")
    WHERE approved."template_name" = template."name"
  );

  IF unapproved_names IS NOT NULL THEN
    RAISE EXCEPTION
      'Parcel template categories require explicit mappings before migration; unrecognized template(s): %',
      unapproved_names;
  END IF;
END $$;

ALTER TABLE "parcel_templates"
ADD COLUMN "category_id" BIGINT;

INSERT INTO "categories" ("name", "updated_at")
SELECT required_category."name"::"category", CURRENT_TIMESTAMP
FROM (
  VALUES
    ('FOOD'),
    ('CLOTHING'),
    ('CLEANING'),
    ('BLANKETS'),
    ('SHELTER'),
    ('SCHOOL'),
    ('ELECTRONICS'),
    ('MEDICAL'),
    ('HOUSING_APPLIANCE'),
    ('WATER_SANITATION'),
    ('BABY_SUPPLIES')
) AS required_category("name")
WHERE NOT EXISTS (
  SELECT 1
  FROM "categories" AS existing_category
  WHERE existing_category."name" = required_category."name"::"category"
    AND existing_category."deleted_at" IS NULL
);

UPDATE "parcel_templates" AS template
SET "category_id" = category."id"
FROM (
  VALUES
    ('Family Food Parcel - Staples', 'FOOD'),
    ('Orphan Family Food Parcel', 'FOOD'),
    ('Ramadan Food Basket 2026', 'FOOD'),
    ('Ramadan Hot Meal Kit', 'FOOD'),
    ('Emergency Family Shelter Kit', 'SHELTER'),
    ('Shelter Repair Materials Kit', 'SHELTER'),
    ('Winter Comfort Kit (Mattresses)', 'SHELTER'),
    ('Winter Clothing - Young Children', 'CLOTHING'),
    ('Winter Clothing - Children', 'CLOTHING'),
    ('Winter Clothing - Teen and Adult', 'CLOTHING'),
    ('Orphan Winter Clothing Kit', 'CLOTHING'),
    ('Orphan Clothes', 'CLOTHING'),
    ('Winter Clothing - Children Ages 5-7', 'CLOTHING'),
    ('Winter Clothing - Children Under 10', 'CLOTHING'),
    ('Winter Clothing - Children Under 12', 'CLOTHING'),
    ('Winter Warmth Kit (Blankets)', 'BLANKETS'),
    ('School Kit - Elementary', 'SCHOOL'),
    ('School Kit - Secondary', 'SCHOOL'),
    ('Orphan School Aid', 'SCHOOL'),
    ('Family Hygiene and Cleaning Kit', 'CLEANING'),
    ('Basic Household Kit', 'HOUSING_APPLIANCE'),
    ('Basic Family First Aid Kit', 'MEDICAL'),
    ('Dermatology Care Kit', 'MEDICAL'),
    ('Chronic Disease Medical Kit', 'MEDICAL'),
    ('Solar Lighting Kit', 'ELECTRONICS'),
    ('Student Power Bank Support Kit', 'ELECTRONICS'),
    ('Baby Supplies Parcel', 'BABY_SUPPLIES'),
    ('Water-Sanitation Supplies Parcel', 'WATER_SANITATION')
) AS approved("template_name", "category_name")
JOIN "categories" AS category
  ON category."name" = approved."category_name"::"category"
WHERE template."name" = approved."template_name"
  AND template."category_id" IS NULL;

DO $$
DECLARE
  unassigned_count BIGINT;
BEGIN
  SELECT COUNT(*) INTO unassigned_count
  FROM "parcel_templates"
  WHERE "category_id" IS NULL;

  IF unassigned_count > 0 THEN
    RAISE EXCEPTION
      'Cannot require parcel template categories: % template(s) are unassigned. Add explicit category mappings for custom templates before retrying this migration.',
      unassigned_count;
  END IF;
END $$;

ALTER TABLE "parcel_templates"
ALTER COLUMN "category_id" SET NOT NULL;

ALTER TABLE "parcel_templates"
ADD CONSTRAINT "parcel_templates_category_id_fkey"
FOREIGN KEY ("category_id") REFERENCES "categories"("id")
ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "parcel_templates_category_id_idx"
ON "parcel_templates"("category_id");
