import type { Prisma } from "../../src/generated/prisma/client.js";
import { InventoryTransactionType } from "../../src/generated/prisma/enums.js";
import { prisma } from "../../src/lib/prisma.js";

export type CreateTestInventoryTransactionOverrides = Partial<
  Omit<Prisma.InventoryTransactionUncheckedCreateInput, "createdById">
> & {
  type?: InventoryTransactionType;
  items?: { itemId: bigint; quantity: number }[];
  parcels?: { parcelTemplateId: bigint; quantity: number }[];
};

export const createTestInventoryTransaction = (
  createdById: bigint,
  overrides: CreateTestInventoryTransactionOverrides = {},
) => {
  const { type, items, parcels, ...txOverrides } = overrides;

  return prisma.inventoryTransaction.create({
    data: {
      transactionType:
        txOverrides.transactionType ?? type ?? InventoryTransactionType.ADJUSTMENT,
      createdById,
      ...(txOverrides.notes !== undefined && { notes: txOverrides.notes }),
      ...(txOverrides.donationId !== undefined && { donationId: txOverrides.donationId }),
      ...(txOverrides.sourceInventoryId !== undefined && {
        sourceInventoryId: txOverrides.sourceInventoryId,
      }),
      ...(txOverrides.destinationInventoryId !== undefined && {
        destinationInventoryId: txOverrides.destinationInventoryId,
      }),
      ...(txOverrides.projectId !== undefined && { projectId: txOverrides.projectId }),
      ...(items &&
        items.length > 0 && {
          items: {
            create: items.map((item) => ({
              itemId: item.itemId,
              quantity: item.quantity,
            })),
          },
        }),
      ...(parcels &&
        parcels.length > 0 && {
          parcels: {
            create: parcels.map((parcel) => ({
              parcelTemplateId: parcel.parcelTemplateId,
              quantity: parcel.quantity,
            })),
          },
        }),
    },
    include: {
      sourceInventory: true,
      destinationInventory: true,
      project: true,
      donation: true,
      items: { include: { item: true } },
      parcels: { include: { parcelTemplate: true } },
    },
  });
};
