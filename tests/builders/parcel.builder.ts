import { randomUUID } from "node:crypto";
import type { Prisma } from "../../src/generated/prisma/client.js";
import { CategoryType, ParcelTemplateStatus } from "../../src/generated/prisma/enums.js";
import { prisma } from "../../src/lib/prisma.js";

export type CreateTestParcelTemplateOverrides = Partial<
  Omit<Prisma.ParcelTemplateUncheckedCreateInput, "createdById" | "categoryId">
> & {
  categoryId?: bigint;
  items?: { itemId: bigint; quantity: number }[];
};

const getDefaultCategoryId = async () => {
  const existing = await prisma.category.findFirst({
    where: { name: CategoryType.FOOD, deletedAt: null },
    select: { id: true },
  });
  if (existing) return existing.id;

  const category = await prisma.category.create({
    data: { name: CategoryType.FOOD },
    select: { id: true },
  });
  return category.id;
};

export const createTestParcelTemplate = async (
  createdById: bigint,
  overrides: CreateTestParcelTemplateOverrides = {},
) => {
  const { items, ...templateOverrides } = overrides;

  return prisma.parcelTemplate.create({
    data: {
      name: templateOverrides.name ?? `test-parcel-${randomUUID()}`,
      categoryId: templateOverrides.categoryId ?? await getDefaultCategoryId(),
      status: templateOverrides.status ?? ParcelTemplateStatus.ACTIVE,
      createdById,
      ...(templateOverrides.description !== undefined && {
        description: templateOverrides.description,
      }),
      ...(items &&
        items.length > 0 && {
          parcelItems: {
            create: items.map((item) => ({
              itemId: item.itemId,
              quantity: item.quantity,
            })),
          },
        }),
    },
    include: {
      category: true,
      parcelItems: {
        include: { item: true },
      },
    },
  });
};

export const createTestParcelItem = (
  templateId: bigint,
  itemId: bigint,
  quantity = 1,
) =>
  prisma.parcelItem.create({
    data: {
      parcelTemplateId: templateId,
      itemId,
      quantity,
    },
  });
