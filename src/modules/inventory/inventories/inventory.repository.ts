import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { CreateInventoryData, ListInventoriesQuery, UpdateInventoryData } from "./inventory.types.js";

import type { DbClient } from "../../../common/types/db-client.type.js";

const includeRelations = {
  branch: true,
  inventoryItems: { include: { item: true } },
  inventoryParcels: { include: { parcelTemplate: true } },
};
type InventoryFilters = Pick<ListInventoriesQuery, "search"> & { branchId?: bigint };

const buildWhere = (filters: InventoryFilters): Prisma.InventoryWhereInput => ({
  isActive: true,
  ...(filters.branchId !== undefined && { branchId: filters.branchId }),
  ...(filters.search !== undefined && { name: { contains: filters.search, mode: "insensitive" } }),
});

export const create = async (data: CreateInventoryData, tx: DbClient = prisma) =>
  tx.inventory.create({
    data: {
      name: data.name,
      branchId: data.branchId,
      createdById: data.createdById,
      ...(data.location !== undefined && { location: data.location }),
    },
    include: includeRelations,
  });

export const findMany = async (filters: InventoryFilters, skip: number, take: number) =>
  prisma.inventory.findMany({
    where: buildWhere(filters),
    include: includeRelations,
    orderBy: { createdAt: "desc" },
    skip,
    take,
  });

export const count = async (filters: InventoryFilters) =>
  prisma.inventory.count({ where: buildWhere(filters) });

export const findById = async (id: bigint, tx: DbClient = prisma) =>
  tx.inventory.findUnique({
    where: { id },
    include: includeRelations,
  });

export const findByNameAndBranch = async (branchId: bigint, name: string) =>
  prisma.inventory.findFirst({
    where: { branchId, name },
  });

export const update = async (id: bigint, data: UpdateInventoryData, tx: DbClient = prisma) =>
  tx.inventory.update({
    where: { id },
    data: {
      ...(data.name !== undefined && { name: data.name }),
      ...(data.location !== undefined && { location: data.location }),
    },
    include: includeRelations,
  });

export const deactivate = async (id: bigint, tx: DbClient = prisma) =>
  tx.inventory.update({
    where: { id },
    data: { isActive: false },
  });

export const getInventoryItems = async (inventoryId: bigint) =>
  prisma.inventoryItem.findMany({
    where: { inventoryId },
    include: { item: true },
  });

export const getInventoryItem = async (inventoryId: bigint, itemId: bigint) =>
  prisma.inventoryItem.findFirst({
    where: { 
      inventoryId, 
      item: { id: itemId} },
    include: { item: true },
  });

export const getInventoryParcel = async (inventoryId: bigint, parcelId: bigint) =>
  prisma.inventoryParcel.findFirst({
    where: { 
      inventoryId, 
      parcelTemplate: { id: parcelId} },
    include: { parcelTemplate: true },
  });
export const getInventoryParcels = async (inventoryId: bigint) =>
  prisma.inventoryParcel.findMany({
    where: { inventoryId },
    include: { parcelTemplate: true },
  });