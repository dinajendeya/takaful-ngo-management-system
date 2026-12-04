import { randomUUID } from "node:crypto";
import type { Prisma } from "../../src/generated/prisma/client.js";
import { prisma } from "../../src/lib/prisma.js";

export type CreateTestInventoryOverrides = Partial<
  Omit<Prisma.InventoryUncheckedCreateInput, "branchId" | "createdById">
>;

export type CreateTestInventoryItemOverrides = Partial<
  Omit<Prisma.InventoryItemUncheckedCreateInput, "inventoryId" | "itemId" | "quantity">
>;

export type CreateTestInventoryParcelOverrides = Partial<
  Omit<
    Prisma.InventoryParcelUncheckedCreateInput,
    "inventoryId" | "parcelTemplateId" | "quantity"
  >
>;

export const createTestInventory = (
  branchId: bigint,
  createdById: bigint,
  overrides: CreateTestInventoryOverrides = {},
) =>
  prisma.inventory.create({
    data: {
      name: overrides.name ?? `test-inventory-${randomUUID()}`,
      branchId,
      createdById,
      ...(overrides.location !== undefined && { location: overrides.location }),
      ...(overrides.isActive !== undefined && { isActive: overrides.isActive }),
    },
    include: {
      branch: true,
      inventoryItems: { include: { item: true } },
      inventoryParcels: { include: { parcelTemplate: true } },
    },
  });

export const createTestInventoryItem = (
  inventoryId: bigint,
  itemId: bigint,
  quantity: number,
  overrides: CreateTestInventoryItemOverrides = {},
) =>
  prisma.inventoryItem.create({
    data: {
      inventoryId,
      itemId,
      quantity,
      ...(overrides.lowStockThreshold !== undefined && {
        lowStockThreshold: overrides.lowStockThreshold,
      }),
      ...(overrides.notes !== undefined && { notes: overrides.notes }),
    },
  });

export const createTestInventoryParcel = (
  inventoryId: bigint,
  templateId: bigint,
  quantity: number,
  _overrides: CreateTestInventoryParcelOverrides = {},
) =>
  prisma.inventoryParcel.create({
    data: {
      inventoryId,
      parcelTemplateId: templateId,
      quantity,
    },
  });
