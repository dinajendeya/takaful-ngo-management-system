import type { PrismaClient } from "../../src/generated/prisma/client.js";
import { Prisma } from "../../src/generated/prisma/client.js";
import {
  AuditAction,
  AuditEntityType,
  ParcelTemplateStatus,
  PrincipalType,
  UserRole,
} from "../../src/generated/prisma/enums.js";
import { recordAudit } from "../../src/common/utils/audit.js";

type ParcelSeed = {
  name: string;
  description: string;
  items: { name: string; quantity: number }[];
};

const parcelsToSeed: ParcelSeed[] = [
  {
    name: "Family Food Parcel - Staples",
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
    description: "Warm clothing for young children in temporary accommodation.",
    items: [
      { name: "Children's Sweater - Age 4-6", quantity: 1 },
      { name: "Pajamas - Size 6", quantity: 1 },
      { name: "Socks (Pack of 3)", quantity: 1 },
    ],
  },
  {
    name: "Winter Clothing - Children",
    description: "Warm clothing for school-age children.",
    items: [
      { name: "Children's Sweater - Age 7-9", quantity: 1 },
      { name: "Pajamas - Size 8", quantity: 1 },
      { name: "Socks (Pack of 3)", quantity: 1 },
    ],
  },
  {
    name: "Winter Clothing - Teen and Adult",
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
    description: "Basic first aid supplies for household use.",
    items: [
      { name: "First Aid Kit", quantity: 1 },
      { name: "Paracetamol", quantity: 1 },
      { name: "Sterile Bandages", quantity: 2 },
    ],
  },
  {
    name: "Dermatology Care Kit",
    description: "Basic dermatology supplies for referral and clinician-guided use.",
    items: [
      { name: "Dermatology Cream", quantity: 2 },
      { name: "Sterile Bandages", quantity: 1 },
    ],
  },
  {
    name: "Orphan Winter Clothing Kit",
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
    description: "Basic off-grid charging and lighting equipment.",
    items: [
      { name: "Portable Solar Panel", quantity: 1 },
      { name: "Rechargeable LED Lamp", quantity: 2 },
    ],
  },
  {
    name: "Shelter Repair Materials Kit",
    description: "Waterproofing and fastening materials for temporary shelter repair.",
    items: [
      { name: "Heavy-Duty Tarpaulin", quantity: 5 },
      { name: "Nylon Rope", quantity: 1 },
      { name: "Thermal Insulation Sheet", quantity: 1 },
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
      const existing = await tx.parcelTemplate.findFirst({
        where: { name: parcelSeed.name },
      });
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
