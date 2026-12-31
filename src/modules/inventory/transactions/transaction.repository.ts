import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { InventoryTransactionType, ProjectParcelStatus, ProjectStatus } from "../../../generated/prisma/enums.js";
import * as parcelAidRepository from "../../project/parcel-aids/parcel-aid.repository.js";
import type { CreateTransactionData, ListTransactionsQuery } from "./transaction.types.js";
import { AppError } from "../../../common/utils/AppError.js";

type TransactionFilters = Pick<ListTransactionsQuery, "transactionType" | "search">;
import type { DbClient } from "../../../common/types/db-client.type.js";

const includeRelations = {
  sourceInventory: true,
  destinationInventory: true,
  project: true,
  distribution: { select: { id: true, distributedAt: true } },
  donation: { select: { id: true, status: true, createdAt: true } },
  items: { include: { item: true } },
  parcels: { include: { parcelTemplate: true } },
};

const executeInTransaction = async (data: CreateTransactionData, tx: Prisma.TransactionClient) => {
  const destinationInventoryId = data.transactionType === InventoryTransactionType.PROJECT_ALLOCATION
    ? data.destinationInventoryId ?? data.sourceInventoryId
    : data.destinationInventoryId;
  const preserveSourceStock = data.transactionType === InventoryTransactionType.PROJECT_ALLOCATION
    && data.sourceInventoryId === destinationInventoryId;
  const projectParcels = new Map<string, { id: bigint; status: ProjectParcelStatus }>();

  if (data.transactionType === InventoryTransactionType.PROJECT_ALLOCATION) {
    if (!data.projectId || !data.sourceInventoryId || !destinationInventoryId) {
      throw new AppError("Project, source inventory, and destination inventory are required for project allocation", 400);
    }
    const project = await tx.project.findUnique({
      where: { id: data.projectId },
      select: { id: true, status: true },
    });
    if (!project) throw new AppError("Project not found", 404);
    if (project.status === ProjectStatus.CANCELLED || project.status === ProjectStatus.COMPLETED) {
      throw new AppError("Inventory cannot be allocated to a completed or cancelled project", 400);
    }

    const orderedParcels = [...data.parcels].sort((a, b) =>
      a.parcelTemplateId < b.parcelTemplateId ? -1 : a.parcelTemplateId > b.parcelTemplateId ? 1 : 0,
    );
    for (const parcel of orderedParcels) {
      const projectParcel = await parcelAidRepository.findForInventoryAllocation(
        data.projectId,
        parcel.parcelTemplateId,
        tx,
      );
      if (!projectParcel) throw new AppError("Parcel is not configured for the selected project", 400);
      if (
        projectParcel.status === ProjectParcelStatus.CANCELLED
        || projectParcel.status === ProjectParcelStatus.COMPLETED
      ) {
        throw new AppError("Inventory cannot be allocated to a completed or cancelled project parcel", 400);
      }
      projectParcels.set(parcel.parcelTemplateId.toString(), projectParcel);
    }
  }

  const inventoryIds = [...new Set(
    [data.sourceInventoryId, destinationInventoryId]
      .filter((inventoryId): inventoryId is bigint => inventoryId !== undefined)
      .map((inventoryId) => inventoryId.toString()),
  )]
    .map(BigInt)
    .sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
  const orderedParcels = [...data.parcels].sort((a, b) =>
    a.parcelTemplateId < b.parcelTemplateId ? -1 : a.parcelTemplateId > b.parcelTemplateId ? 1 : 0,
  );
  const orderedItems = [...data.items].sort((a, b) =>
    a.itemId < b.itemId ? -1 : a.itemId > b.itemId ? 1 : 0,
  );
  for (const inventoryId of inventoryIds) {
    for (const parcel of orderedParcels) {
      await tx.$queryRaw`
        SELECT "inventory_id"
        FROM "inventory_parcels"
        WHERE "inventory_id" = ${inventoryId}
          AND "parcel_template_id" = ${parcel.parcelTemplateId}
        FOR UPDATE
      `;
    }
    for (const item of orderedItems) {
      await tx.$queryRaw`
        SELECT "inventory_id"
        FROM "inventory_items"
        WHERE "inventory_id" = ${inventoryId} AND "item_id" = ${item.itemId}
        FOR UPDATE
      `;
    }
  }

  if (data.sourceInventoryId) {
    for (const item of data.items) {
      const stock = await tx.inventoryItem.findUnique({
        where: { inventoryId_itemId: { inventoryId: data.sourceInventoryId, itemId: item.itemId } },
        select: { quantity: true },
      });
      if (!stock || Number(stock.quantity) < item.quantity) {
        throw new AppError(`Insufficient stock for item ID ${item.itemId}`, 400);
      }
    }
    for (const parcel of data.parcels) {
      const stock = await tx.inventoryParcel.findUnique({
        where: {
          inventoryId_parcelTemplateId: {
            inventoryId: data.sourceInventoryId,
            parcelTemplateId: parcel.parcelTemplateId,
          },
        },
        select: { quantity: true },
      });
      const allocatedQuantity = await parcelAidRepository.calculateAllocatedQuantity(
        data.sourceInventoryId,
        parcel.parcelTemplateId,
        tx,
      );
      const unallocatedQuantity = (stock?.quantity ?? 0) - allocatedQuantity;
      if (!stock || unallocatedQuantity < parcel.quantity) {
        throw new AppError(`Insufficient unallocated stock for parcel ID ${parcel.parcelTemplateId}`, 400);
      }
    }
  }

  const transaction = await tx.inventoryTransaction.create({
    data: {
      transactionType: data.transactionType,
      ...(data.notes && { notes: data.notes }),
      ...(data.donationId && { donationId: data.donationId }),
      ...(data.projectId && { projectId: data.projectId }),
      ...(data.sourceInventoryId && { sourceInventoryId: data.sourceInventoryId }),
      ...(destinationInventoryId && { destinationInventoryId }),
      createdById: data.createdById,
      items: {
        create: data.items.map((item) => ({ itemId: item.itemId, quantity: item.quantity })),
      },
      parcels: {
        create: data.parcels.map((parcel) => ({
          parcelTemplateId: parcel.parcelTemplateId,
          quantity: parcel.quantity,
        })),
      },
    },
    include: includeRelations,
  });

  if (data.sourceInventoryId && !preserveSourceStock) {
    for (const item of data.items) {
      await tx.inventoryItem.update({
        where: { inventoryId_itemId: { inventoryId: data.sourceInventoryId, itemId: item.itemId } },
        data: { quantity: { decrement: item.quantity } },
      });
    }
    for (const parcel of data.parcels) {
      await tx.inventoryParcel.update({
        where: {
          inventoryId_parcelTemplateId: {
            inventoryId: data.sourceInventoryId,
            parcelTemplateId: parcel.parcelTemplateId,
          },
        },
        data: { quantity: { decrement: parcel.quantity } },
      });
    }
  }

  if (destinationInventoryId && !preserveSourceStock) {
    for (const item of data.items) {
      await tx.inventoryItem.upsert({
        where: { inventoryId_itemId: { inventoryId: destinationInventoryId, itemId: item.itemId } },
        update: { quantity: { increment: item.quantity } },
        create: { inventoryId: destinationInventoryId, itemId: item.itemId, quantity: item.quantity },
      });
    }
    for (const parcel of data.parcels) {
      await tx.inventoryParcel.upsert({
        where: {
          inventoryId_parcelTemplateId: {
            inventoryId: destinationInventoryId,
            parcelTemplateId: parcel.parcelTemplateId,
          },
        },
        update: { quantity: { increment: parcel.quantity } },
        create: {
          inventoryId: destinationInventoryId,
          parcelTemplateId: parcel.parcelTemplateId,
          quantity: parcel.quantity,
        },
      });
    }
  }

  if (data.transactionType === InventoryTransactionType.PROJECT_ALLOCATION && data.projectId && destinationInventoryId) {
    for (const parcel of data.parcels) {
      const projectParcel = projectParcels.get(parcel.parcelTemplateId.toString());
      if (!projectParcel) throw new AppError("Project parcel was not locked for allocation", 500);
      await parcelAidRepository.addInventoryAllocation(
        projectParcel.id,
        destinationInventoryId,
        parcel.quantity,
        tx,
      );
    }
    await tx.project.update({
      where: { id: data.projectId },
      data: { status: ProjectStatus.ACTIVE },
    });
  }

  return transaction;
};

export const execute = async (data: CreateTransactionData, tx?: Prisma.TransactionClient) =>
  tx
    ? executeInTransaction(data, tx)
    : prisma.$transaction((transaction) => executeInTransaction(data, transaction));

const buildWhere = (filters: TransactionFilters): Prisma.InventoryTransactionWhereInput => ({
  ...(filters.transactionType !== undefined && { transactionType: filters.transactionType }),
  ...(filters.search !== undefined && { notes: { contains: filters.search, mode: "insensitive" } }),
});

export const findMany = async (filters: TransactionFilters, skip: number, take: number) =>
  prisma.inventoryTransaction.findMany({
    where: buildWhere(filters),
    include: includeRelations,
    orderBy: { createdAt: "desc" },
    skip,
    take,
  });

export const count = async (filters: TransactionFilters) =>
  prisma.inventoryTransaction.count({ where: buildWhere(filters) });

export const findById = async (id: bigint, tx: DbClient = prisma) =>
  tx.inventoryTransaction.findUnique({
    where: { id },
    include: includeRelations,
  });