import type { PrismaClient } from "../../src/generated/prisma/client.js";
import { Prisma } from "../../src/generated/prisma/client.js";
import {
  AuditAction,
  AuditEntityType,
  CategoryType,
  ParcelTemplateStatus,
  PrincipalType,
  UserRole,
} from "../../src/generated/prisma/enums.js";
import { recordAudit } from "../../src/common/utils/audit.js";

type ParcelSeed = {
  name: string;
  category: CategoryType;
  description: string;
  items: { name: string; quantity: number }[];
};

const parcelsToSeed: ParcelSeed[] = [
  {
    name: "Family Food Parcel - Staples",
    category: CategoryType.FOOD,
    description: "Staple foods and shelf-stable protein for a displaced household.",
    items: [
      { name: "Wheat Flour", quantity: 10 },
      { name: "White Rice", quantity: 5 },
      { name: "Cooking Oil", quantity: 3 },
      { name: "Dates", quantity: 1 },
      { name: "Red Lentils", quantity: 2 },
      { name: "Canned Beans", quantity: 4 },
      { name: "Canned Chicken", quantity: 2 },
    ],
  },
  {
    name: "Emergency Family Shelter Kit",
    category: CategoryType.SHELTER,
    description: "Temporary shelter and repair materials for a family.",
    items: [
      { name: "Family Tent", quantity: 1 },
      { name: "Heavy-Duty Tarpaulin", quantity: 10 },
      { name: "Thermal Insulation Sheet", quantity: 1 },
      { name: "Nylon Rope", quantity: 1 },
    ],
  },
  {
    name: "Winter Clothing - Young Children",
    category: CategoryType.CLOTHING,
    description: "Warm clothing for young children in temporary accommodation.",
    items: [
      { name: "Children's Sweater - Age 4-6", quantity: 1 },
      { name: "Pajamas - Size 6", quantity: 1 },
      { name: "Socks (Pack of 3)", quantity: 1 },
    ],
  },
  {
    name: "Winter Clothing - Children",
    category: CategoryType.CLOTHING,
    description: "Warm clothing for school-age children.",
    items: [
      { name: "Children's Sweater - Age 7-9", quantity: 1 },
      { name: "Pajamas - Size 8", quantity: 1 },
      { name: "Socks (Pack of 3)", quantity: 1 },
    ],
  },
  {
    name: "Winter Clothing - Teen and Adult",
    category: CategoryType.CLOTHING,
    description: "Winter clothing in specified adult and footwear sizes.",
    items: [
      { name: "Men's Winter Jacket - M", quantity: 1 },
      { name: "Sneakers - Size 40", quantity: 1 },
      { name: "Pajamas - Size 12", quantity: 1 },
      { name: "Socks (Pack of 3)", quantity: 1 },
    ],
  },
  {
    name: "School Kit - Elementary",
    category: CategoryType.SCHOOL,
    description: "Basic educational supplies for elementary students.",
    items: [
      { name: "A4 Notebooks", quantity: 2 },
      { name: "School Backpack", quantity: 1 },
      { name: "Pencil Case", quantity: 1 },
      { name: "Math Textbook", quantity: 1 },
    ],
  },
  {
    name: "School Kit - Secondary",
    category: CategoryType.SCHOOL,
    description: "Educational supplies for middle and secondary students.",
    items: [
      { name: "A4 Notebooks", quantity: 4 },
      { name: "School Backpack", quantity: 1 },
      { name: "Pencil Case", quantity: 1 },
      { name: "Math Textbook", quantity: 1 },
    ],
  },
  {
    name: "Family Hygiene and Cleaning Kit",
    category: CategoryType.CLEANING,
    description: "Household hygiene and sanitation supplies.",
    items: [
      { name: "Bar Soap", quantity: 5 },
      { name: "Shampoo", quantity: 2 },
      { name: "Laundry Detergent", quantity: 2 },
      { name: "Toothpaste", quantity: 2 },
      { name: "Sanitary Pads", quantity: 2 },
    ],
  },
  {
    name: "Basic Household Kit",
    category: CategoryType.HOUSING_APPLIANCE,
    description: "Essential kitchenware and household water storage.",
    items: [
      { name: "Cooking Pot", quantity: 1 },
      { name: "Plastic Plates Set", quantity: 1 },
      { name: "Stainless Steel Cutlery", quantity: 1 },
      { name: "Water Bucket 10L", quantity: 1 },
    ],
  },
  {
    name: "Basic Family First Aid Kit",
    category: CategoryType.MEDICAL,
    description: "Basic first aid supplies for household use.",
    items: [
      { name: "First Aid Kit", quantity: 1 },
      { name: "Paracetamol", quantity: 1 },
      { name: "Sterile Bandages", quantity: 2 },
    ],
  },
  {
    name: "Dermatology Care Kit",
    category: CategoryType.MEDICAL,
    description: "Basic dermatology supplies for referral and clinician-guided use.",
    items: [
      { name: "Dermatology Cream", quantity: 2 },
      { name: "Sterile Bandages", quantity: 1 },
    ],
  },
  {
    name: "Orphan Winter Clothing Kit",
    category: CategoryType.CLOTHING,
    description: "Sized warm clothing and footwear for an eligible child.",
    items: [
      { name: "Children's Sweater - Age 7-9", quantity: 1 },
      { name: "Pajamas - Size 8", quantity: 1 },
      { name: "Sneakers - Size 40", quantity: 1 },
      { name: "Socks (Pack of 3)", quantity: 1 },
    ],
  },
  {
    name: "Orphan Family Food Parcel",
    category: CategoryType.FOOD,
    description: "Shelf-stable food items for a household caring for orphaned children.",
    items: [
      { name: "Milk Powder", quantity: 2 },
      { name: "Dates", quantity: 1 },
      { name: "Canned Chicken", quantity: 2 },
      { name: "Pasta", quantity: 3 },
    ],
  },
  {
    name: "Solar Lighting Kit",
    category: CategoryType.ELECTRONICS,
    description: "Basic off-grid charging and lighting equipment.",
    items: [
      { name: "Portable Solar Panel", quantity: 1 },
      { name: "Rechargeable LED Lamp", quantity: 2 },
    ],
  },
  {
    name: "Shelter Repair Materials Kit",
    category: CategoryType.SHELTER,
    description: "Waterproofing and fastening materials for temporary shelter repair.",
    items: [
      { name: "Heavy-Duty Tarpaulin", quantity: 5 },
      { name: "Nylon Rope", quantity: 1 },
      { name: "Thermal Insulation Sheet", quantity: 1 },
    ],
  },
  {
    name: "Chronic Disease Medical Kit",
    category: CategoryType.MEDICAL,
    description: "Home monitoring and medication-organization supplies for people with chronic conditions; medication remains subject to clinical prescription.",
    items: [
      { name: "Digital Blood Pressure Monitor", quantity: 1 },
      { name: "Blood Glucose Monitor", quantity: 1 },
      { name: "Glucose Test Strips", quantity: 2 },
      { name: "Weekly Pill Organizer", quantity: 1 },
    ],
  },
  {
    name: "Orphan Clothes",
    category: CategoryType.CLOTHING,
    description: "Sized winter clothing and footwear for school-age orphaned children.",
    items: [
      { name: "Children's Sweater - Age 7-9", quantity: 1 },
      { name: "Pajamas - Size 8", quantity: 1 },
      { name: "Children's Sneakers - Size 30", quantity: 1 },
      { name: "Socks (Pack of 3)", quantity: 1 },
    ],
  },
  {
    name: "Orphan School Aid",
    category: CategoryType.SCHOOL,
    description: "School supplies for orphaned children attending primary and middle school.",
    items: [
      { name: "A4 Notebooks", quantity: 3 },
      { name: "School Backpack", quantity: 1 },
      { name: "Pencil Case", quantity: 1 },
      { name: "Math Textbook", quantity: 1 },
    ],
  },
  {
    name: "Ramadan Food Basket 2026",
    category: CategoryType.FOOD,
    description: "Staple foods and shelf-stable protein for a household during Ramadan 2026.",
    items: [
      { name: "Wheat Flour", quantity: 10 },
      { name: "White Rice", quantity: 5 },
      { name: "Cooking Oil", quantity: 3 },
      { name: "Dates", quantity: 2 },
      { name: "Red Lentils", quantity: 2 },
      { name: "Canned Beans", quantity: 4 },
      { name: "Canned Chicken", quantity: 2 },
    ],
  },
  {
    name: "Ramadan Hot Meal Kit",
    category: CategoryType.FOOD,
    description: "Shelf-stable ingredients for preparing a family meal during Ramadan.",
    items: [
      { name: "Canned Beans", quantity: 2 },
      { name: "Pasta", quantity: 2 },
      { name: "Canned Chicken", quantity: 1 },
      { name: "Cooking Oil", quantity: 1 },
      { name: "Dates", quantity: 1 },
    ],
  },
  {
    name: "Winter Warmth Kit (Blankets)",
    category: CategoryType.BLANKETS,
    description: "Thermal blankets to help families stay warm in temporary accommodation.",
    items: [
      { name: "Thermal Winter Blanket", quantity: 2 },
      { name: "Fleece Blanket", quantity: 1 },
    ],
  },
  {
    name: "Winter Comfort Kit (Mattresses)",
    category: CategoryType.SHELTER,
    description: "Sleeping and thermal insulation supplies for households in temporary shelters.",
    items: [
      { name: "Foam Mattress", quantity: 2 },
      { name: "Thermal Winter Blanket", quantity: 2 },
    ],
  },
  {
    name: "Winter Clothing - Children Ages 5-7",
    category: CategoryType.CLOTHING,
    description: "Winter clothing kit sized for children approximately 5 to 7 years old.",
    items: [
      { name: "Children's Winter Coat - Age 5-7", quantity: 1 },
      { name: "Pajamas - Size 6", quantity: 1 },
      { name: "Children's Sneakers - Size 30", quantity: 1 },
    ],
  },
  {
    name: "Winter Clothing - Children Under 10",
    category: CategoryType.CLOTHING,
    description: "Winter clothing kit sized for children under 10 years old.",
    items: [
      { name: "Children's Winter Outfit - Under 10", quantity: 1 },
      { name: "Pajamas - Size 8", quantity: 1 },
      { name: "Children's Sneakers - Size 30", quantity: 1 },
    ],
  },
  {
    name: "Winter Clothing - Children Under 12",
    category: CategoryType.CLOTHING,
    description: "Winter clothing kit sized for children under 12 years old.",
    items: [
      { name: "Children's Winter Outfit - Under 12", quantity: 1 },
      { name: "Pajamas - Size 10", quantity: 1 },
      { name: "Children's Sneakers - Size 34", quantity: 1 },
    ],
  },
  {
    name: "Student Power Bank Support Kit",
    category: CategoryType.ELECTRONICS,
    description: "Portable charging support for students with limited access to electricity.",
    items: [
      { name: "Power Bank 20000mAh", quantity: 1 },
      { name: "Rechargeable LED Lamp", quantity: 1 },
    ],
  },
  {
    name: "Baby Supplies Parcel",
    category: CategoryType.BABY_SUPPLIES,
    description: "Basic hygiene and feeding supplies for a household with a baby under two.",
    items: [
      { name: "Baby Diapers", quantity: 1 },
      { name: "Baby Wipes", quantity: 1 },
      { name: "Baby Shampoo", quantity: 1 },
      { name: "Baby Feeding Bottle", quantity: 1 },
    ],
  },
  {
    name: "Water-Sanitation Supplies Parcel",
    category: CategoryType.WATER_SANITATION,
    description: "Household safe-water storage and treatment supplies.",
    items: [
      { name: "Reusable 20L Water Container", quantity: 2 },
      { name: "Water Purification Tablets", quantity: 2 },
    ],
  },
];

export async function seedParcels(prisma: PrismaClient) {
  console.log("  -> Seeding Parcel Templates...");

  const inventoryManager = await prisma.user.findFirstOrThrow({
    where: { role: UserRole.INVENTORY_MANAGER, isActive: true },
  });
  const allItems = await prisma.item.findMany();
  const itemMap = new Map(allItems.map((item) => [item.name, item.id]));
  const categories = await prisma.category.findMany({
    where: { deletedAt: null },
    select: { id: true, name: true },
  });
  const categoryMap = new Map(categories.map((category) => [category.name, category.id]));

  const parcelsWithItems = parcelsToSeed.map((parcel) => ({
    ...parcel,
    items: parcel.items.map((item) => {
      const itemId = itemMap.get(item.name);
      if (itemId === undefined) {
        throw new Error(`Catalog item "${item.name}" required by parcel "${parcel.name}" was not seeded.`);
      }
      return {
        itemId,
        quantity: new Prisma.Decimal(item.quantity),
      };
    }),
  }));

  await prisma.$transaction(async (tx) => {
    for (const parcelSeed of parcelsWithItems) {
      const categoryId = categoryMap.get(parcelSeed.category);
      if (categoryId === undefined) {
        throw new Error(`Catalog category "${parcelSeed.category}" required by parcel "${parcelSeed.name}" was not seeded.`);
      }

      const existing = await tx.parcelTemplate.findFirst({
        where: { name: parcelSeed.name },
      });
      if (existing && existing.categoryId !== categoryId) {
        const updated = await tx.parcelTemplate.update({
          where: { id: existing.id },
          data: { categoryId },
        });
        await recordAudit({
          userId: inventoryManager.id,
          principalType: PrincipalType.USER,
          action: AuditAction.UPDATE,
          entityType: AuditEntityType.PARCEL,
          entityId: updated.id,
          oldValues: { categoryId: existing.categoryId },
          newValues: { categoryId: updated.categoryId },
        }, tx);
      }
      if (existing) {
        const existingAudit = await tx.auditLog.findFirst({
          where: { entityType: AuditEntityType.PARCEL, entityId: existing.id },
          select: { id: true },
        });
        if (!existingAudit) {
          await recordAudit({
            userId: inventoryManager.id,
            principalType: PrincipalType.USER,
            action: AuditAction.CREATE,
            entityType: AuditEntityType.PARCEL,
            entityId: existing.id,
            newValues: existing,
          }, tx);
        }
        continue;
      }

      const parcel = await tx.parcelTemplate.create({
        data: {
          name: parcelSeed.name,
          categoryId,
          description: parcelSeed.description,
          status: ParcelTemplateStatus.ACTIVE,
          createdById: inventoryManager.id,
          parcelItems: {
            create: parcelSeed.items,
          },
        },
        include: {
          parcelItems: { include: { item: true } },
        },
      });
      await recordAudit({
        userId: inventoryManager.id,
        principalType: PrincipalType.USER,
        action: AuditAction.CREATE,
        entityType: AuditEntityType.PARCEL,
        entityId: parcel.id,
        newValues: parcel,
      }, tx);
    }
  });

  console.log(`  ✅ Parcel Templates seeded (${parcelsToSeed.length} parcels).`);
}
