import { randomUUID } from "node:crypto";
import type { Prisma } from "../../src/generated/prisma/client.js";
import { ParcelTemplateStatus } from "../../src/generated/prisma/enums.js";
import { prisma } from "../../src/lib/prisma.js";

export type CreateTestParcelTemplateOverrides = Partial<
  Omit<Prisma.ParcelTemplateUncheckedCreateInput, "createdById">
> & {
  items?: { itemId: bigint; quantity: number }[];
};

export const createTestParcelTemplate = (
  createdById: bigint,
  overrides: CreateTestParcelTemplateOverrides = {},
) => {
  const { items, ...templateOverrides } = overrides;

  return prisma.parcelTemplate.create({
    data: {
      name: templateOverrides.name ?? `test-parcel-${randomUUID()}`,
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
