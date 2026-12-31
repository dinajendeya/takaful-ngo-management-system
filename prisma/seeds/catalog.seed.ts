import type { PrismaClient } from "../../src/generated/prisma/client.js";
import {
  AuditAction,
  AuditEntityType,
  CategoryType,
  Unit,
} from "../../src/generated/prisma/enums.js";
import { recordAudit } from "../../src/common/utils/audit.js";

const categoriesToSeed = [
  { name: CategoryType.FOOD, description: "Staple foods and non-perishable supplies." },
  { name: CategoryType.CLOTHING, description: "Clothing, footwear, and apparel in distinct sizes." },
  { name: CategoryType.CLEANING, description: "Hygiene and sanitation supplies." },
  { name: CategoryType.SHELTER, description: "Family tents and materials for shelter construction and repair." },
  { name: CategoryType.HOUSING_APPLIANCE, description: "Kitchenware and basic household items." },
  { name: CategoryType.SCHOOL, description: "Educational supplies for students." },
  { name: CategoryType.MEDICAL, description: "First aid, medicines, and medical supplies." },
  { name: CategoryType.ELECTRONICS, description: "Essential electronics and off-grid power supplies." },
  { name: CategoryType.BLANKETS, description: "Blankets and bedding for cold-weather relief." },
  { name: CategoryType.BABY_SUPPLIES, description: "Essential hygiene and feeding supplies for babies under two." },
  { name: CategoryType.WATER_SANITATION, description: "Safe water storage, treatment, and household sanitation supplies." },
];

const itemsToSeed = [
  { name: "Wheat Flour", category: CategoryType.FOOD, unit: Unit.KILOGRAM, description: "Wheat flour for bread and family meals." },
  { name: "White Rice", category: CategoryType.FOOD, unit: Unit.KILOGRAM, description: "Long-grain white rice, suitable for household food parcels." },
  { name: "Cooking Oil", category: CategoryType.FOOD, unit: Unit.LITER, description: "Vegetable cooking oil in sealed containers." },
  { name: "Canned Beans", category: CategoryType.FOOD, unit: Unit.BOX, description: "Ready-to-eat canned beans with a long shelf life." },
  { name: "Milk Powder", category: CategoryType.FOOD, unit: Unit.PACKAGE, description: "Sealed powdered milk package." },
  { name: "White Sugar", category: CategoryType.FOOD, unit: Unit.KILOGRAM, description: "Granulated white sugar." },
  { name: "Pasta", category: CategoryType.FOOD, unit: Unit.PACKAGE, description: "Dried pasta in a sealed package." },
  { name: "Red Lentils", category: CategoryType.FOOD, unit: Unit.KILOGRAM, description: "Dried red lentils for cooking." },
  { name: "Canned Chicken", category: CategoryType.FOOD, unit: Unit.BOX, description: "Shelf-stable canned chicken." },
  { name: "Dates", category: CategoryType.FOOD, unit: Unit.KILOGRAM, description: "Packaged dates for household food parcels." },

  { name: "Men's Winter Jacket - M", category: CategoryType.CLOTHING, unit: Unit.PIECE, description: "Water-resistant winter jacket, adult medium." },
  { name: "Men's Winter Jacket - L", category: CategoryType.CLOTHING, unit: Unit.PIECE, description: "Water-resistant winter jacket, adult large." },
  { name: "Men's Winter Jacket - XL", category: CategoryType.CLOTHING, unit: Unit.PIECE, description: "Water-resistant winter jacket, adult extra-large." },
  { name: "Women's Abaya - 42", category: CategoryType.CLOTHING, unit: Unit.PIECE, description: "Modest abaya, clothing size 42." },
  { name: "Women's Abaya - 44", category: CategoryType.CLOTHING, unit: Unit.PIECE, description: "Modest abaya, clothing size 44." },
  { name: "Women's Abaya - 46", category: CategoryType.CLOTHING, unit: Unit.PIECE, description: "Modest abaya, clothing size 46." },
  { name: "Children's Sweater - Age 4-6", category: CategoryType.CLOTHING, unit: Unit.PIECE, description: "Warm children's sweater, approximate age range 4 to 6." },
  { name: "Children's Sweater - Age 7-9", category: CategoryType.CLOTHING, unit: Unit.PIECE, description: "Warm children's sweater, approximate age range 7 to 9." },
  { name: "Children's Winter Coat - Age 5-7", category: CategoryType.CLOTHING, unit: Unit.PIECE, description: "Warm winter coat sized for children approximately 5 to 7 years old." },
  { name: "Children's Winter Outfit - Under 10", category: CategoryType.CLOTHING, unit: Unit.SET, description: "Winter clothing set sized for children under 10 years old." },
  { name: "Children's Winter Outfit - Under 12", category: CategoryType.CLOTHING, unit: Unit.SET, description: "Winter clothing set sized for children under 12 years old." },
  { name: "Sneakers - Size 40", category: CategoryType.CLOTHING, unit: Unit.PAIR, description: "Durable sneakers, shoe size 40." },
  { name: "Sneakers - Size 42", category: CategoryType.CLOTHING, unit: Unit.PAIR, description: "Durable sneakers, shoe size 42." },
  { name: "Sneakers - Size 44", category: CategoryType.CLOTHING, unit: Unit.PAIR, description: "Durable sneakers, shoe size 44." },
  { name: "Children's Sneakers - Size 30", category: CategoryType.CLOTHING, unit: Unit.PAIR, description: "Durable children's sneakers, shoe size 30." },
  { name: "Children's Sneakers - Size 34", category: CategoryType.CLOTHING, unit: Unit.PAIR, description: "Durable children's sneakers, shoe size 34." },
  { name: "Socks (Pack of 3)", category: CategoryType.CLOTHING, unit: Unit.PACKAGE, description: "Pack of three warm everyday sock pairs." },
  { name: "Pajamas - Size 6", category: CategoryType.CLOTHING, unit: Unit.PIECE, description: "Children's pajama set, size 6." },
  { name: "Pajamas - Size 8", category: CategoryType.CLOTHING, unit: Unit.PIECE, description: "Children's pajama set, size 8." },
  { name: "Pajamas - Size 10", category: CategoryType.CLOTHING, unit: Unit.PIECE, description: "Children's pajama set, size 10." },
  { name: "Pajamas - Size 12", category: CategoryType.CLOTHING, unit: Unit.PIECE, description: "Children's pajama set, size 12." },

  { name: "Bar Soap", category: CategoryType.CLEANING, unit: Unit.PIECE, description: "Basic bathing and hand-washing soap bar." },
  { name: "Shampoo", category: CategoryType.CLEANING, unit: Unit.PIECE, description: "Family-size shampoo bottle." },
  { name: "Laundry Detergent", category: CategoryType.CLEANING, unit: Unit.KILOGRAM, description: "Powder laundry detergent." },
  { name: "Toothpaste", category: CategoryType.CLEANING, unit: Unit.PIECE, description: "Fluoride toothpaste tube." },
  { name: "Sanitary Pads", category: CategoryType.CLEANING, unit: Unit.PACKAGE, description: "Sealed package of menstrual hygiene pads." },

  { name: "Family Tent", category: CategoryType.SHELTER, unit: Unit.PIECE, description: "Weather-resistant family tent for temporary shelter." },
  { name: "Heavy-Duty Tarpaulin", category: CategoryType.SHELTER, unit: Unit.METER, description: "Reinforced waterproof tarpaulin sold by the meter." },
  { name: "Thermal Insulation Sheet", category: CategoryType.SHELTER, unit: Unit.ROLL, description: "Thermal insulation sheet supplied as a roll." },
  { name: "Nylon Rope", category: CategoryType.SHELTER, unit: Unit.ROLL, description: "Durable nylon rope for tent securing and shelter repair." },
  { name: "Thermal Winter Blanket", category: CategoryType.SHELTER, unit: Unit.PIECE, description: "Thermal blanket for cold-weather sleeping conditions." },
  { name: "Fleece Blanket", category: CategoryType.SHELTER, unit: Unit.PIECE, description: "Warm fleece blanket for household use." },
  { name: "Foam Mattress", category: CategoryType.SHELTER, unit: Unit.PIECE, description: "Foam sleeping mattress for temporary accommodation." },

  { name: "Cooking Pot", category: CategoryType.HOUSING_APPLIANCE, unit: Unit.PIECE, description: "Large durable cooking pot for family use." },
  { name: "Plastic Plates Set", category: CategoryType.HOUSING_APPLIANCE, unit: Unit.SET, description: "Reusable set of household plates." },
  { name: "Stainless Steel Cutlery", category: CategoryType.HOUSING_APPLIANCE, unit: Unit.SET, description: "Reusable stainless-steel family cutlery set." },
  { name: "Water Bucket 10L", category: CategoryType.HOUSING_APPLIANCE, unit: Unit.PIECE, description: "Durable 10-liter household water bucket." },

  { name: "A4 Notebooks", category: CategoryType.SCHOOL, unit: Unit.PACKAGE, description: "Package of lined A4 student notebooks." },
  { name: "School Backpack", category: CategoryType.SCHOOL, unit: Unit.PIECE, description: "Durable school backpack." },
  { name: "Pencil Case", category: CategoryType.SCHOOL, unit: Unit.SET, description: "Pencil case supplied as a student stationery set." },
  { name: "Math Textbook", category: CategoryType.SCHOOL, unit: Unit.PIECE, description: "Mathematics textbook for school students." },

  { name: "First Aid Kit", category: CategoryType.MEDICAL, unit: Unit.SET, description: "Basic first aid kit for household use." },
  { name: "Paracetamol", category: CategoryType.MEDICAL, unit: Unit.BOX, description: "Box of paracetamol; dispense according to clinical guidance." },
  { name: "Sterile Bandages", category: CategoryType.MEDICAL, unit: Unit.PACKAGE, description: "Package of sterile wound dressings." },
  { name: "Dermatology Cream", category: CategoryType.MEDICAL, unit: Unit.PIECE, description: "Topical dermatology cream; use according to clinical guidance." },
  { name: "Digital Blood Pressure Monitor", category: CategoryType.MEDICAL, unit: Unit.PIECE, description: "Digital blood pressure monitor for home health monitoring." },
  { name: "Blood Glucose Monitor", category: CategoryType.MEDICAL, unit: Unit.PIECE, description: "Blood glucose meter for routine monitoring." },
  { name: "Glucose Test Strips", category: CategoryType.MEDICAL, unit: Unit.PACKAGE, description: "Compatible glucose test strips; use with the matching meter." },
  { name: "Weekly Pill Organizer", category: CategoryType.MEDICAL, unit: Unit.PIECE, description: "Reusable weekly medicine organizer; does not contain medication." },

  { name: "Portable Solar Panel", category: CategoryType.ELECTRONICS, unit: Unit.PIECE, description: "Portable solar panel for basic off-grid charging." },
  { name: "Rechargeable LED Lamp", category: CategoryType.ELECTRONICS, unit: Unit.PIECE, description: "Rechargeable LED lamp for lighting during power interruptions." },
  { name: "Power Bank 20000mAh", category: CategoryType.ELECTRONICS, unit: Unit.PIECE, description: "Rechargeable 20,000 mAh power bank for student device charging." },
  { name: "Baby Diapers", category: CategoryType.BABY_SUPPLIES, unit: Unit.PACKAGE, description: "Pack of disposable diapers for babies under two." },
  { name: "Baby Wipes", category: CategoryType.BABY_SUPPLIES, unit: Unit.PACKAGE, description: "Pack of gentle hygiene wipes for babies." },
  { name: "Baby Shampoo", category: CategoryType.BABY_SUPPLIES, unit: Unit.PIECE, description: "Gentle shampoo suitable for babies." },
  { name: "Baby Feeding Bottle", category: CategoryType.BABY_SUPPLIES, unit: Unit.PIECE, description: "Reusable feeding bottle for babies." },
  { name: "Reusable 20L Water Container", category: CategoryType.WATER_SANITATION, unit: Unit.PIECE, description: "Reusable food-grade 20-liter container for household water storage." },
  { name: "Water Purification Tablets", category: CategoryType.WATER_SANITATION, unit: Unit.BOX, description: "Box of water purification tablets; follow product safety instructions." },
  { name: "Household Water Filter", category: CategoryType.WATER_SANITATION, unit: Unit.PIECE, description: "Household water filter for point-of-use treatment." },
  { name: "Portable Handwashing Station", category: CategoryType.WATER_SANITATION, unit: Unit.PIECE, description: "Portable handwashing station for household sanitation." },
] satisfies Array<{
  name: string;
  category: CategoryType;
  unit: Unit;
  description: string;
}>;

export async function seedCatalog(prisma: PrismaClient) {
  console.log("  -> Seeding Catalog (Categories & Items)...");

  await prisma.$transaction(async (tx) => {
    const categoryMap = new Map<CategoryType, bigint>();

    for (const categorySeed of categoriesToSeed) {
      const existing = await tx.category.findFirst({
        where: { name: categorySeed.name, deletedAt: null },
      });
      const category = existing
        ? await tx.category.update({
          where: { id: existing.id },
          data: { description: categorySeed.description },
        })
        : await tx.category.create({ data: categorySeed });
      categoryMap.set(category.name, category.id);

      const existingAudit = await tx.auditLog.findFirst({
        where: { entityType: AuditEntityType.CATEGORY, entityId: category.id },
        select: { id: true },
      });
      if (!existing || existing.description !== category.description || !existingAudit) {
        await recordAudit({
          userId: null,
          principalType: null,
          action: existing ? AuditAction.UPDATE : AuditAction.CREATE,
          entityType: AuditEntityType.CATEGORY,
          entityId: category.id,
          ...(existing && { oldValues: existing }),
          newValues: category,
        }, tx);
      }
    }

    for (const itemSeed of itemsToSeed) {
      const categoryId = categoryMap.get(itemSeed.category);
      if (categoryId === undefined) {
        throw new Error(`Catalog category "${itemSeed.category}" was not seeded.`);
      }

      const existing = await tx.item.findFirst({
        where: { name: itemSeed.name, categoryId },
      });
      if (existing) {
        const existingAudit = await tx.auditLog.findFirst({
          where: { entityType: AuditEntityType.ITEM, entityId: existing.id },
          select: { id: true },
        });
        if (!existingAudit) {
          await recordAudit({
            userId: null,
            principalType: null,
            action: AuditAction.CREATE,
            entityType: AuditEntityType.ITEM,
            entityId: existing.id,
            newValues: existing,
          }, tx);
        }
        continue;
      }

      const item = await tx.item.create({
        data: {
          name: itemSeed.name,
          categoryId,
          unit: itemSeed.unit,
          description: itemSeed.description,
        },
      });
      await recordAudit({
        userId: null,
        principalType: null,
        action: AuditAction.CREATE,
        entityType: AuditEntityType.ITEM,
        entityId: item.id,
        newValues: item,
      }, tx);
    }
  });

  console.log(`  ✅ Catalog seeded (${categoriesToSeed.length} categories, ${itemsToSeed.length} items).`);
}
