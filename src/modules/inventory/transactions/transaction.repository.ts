import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { CreateTransactionData, ListTransactionsQuery } from "./transaction.types.js";

type TransactionFilters = Pick<ListTransactionsQuery, "transactionType" | "search">;
type DbClient = Prisma.TransactionClient | typeof prisma;

const includeRelations = {
  sourceInventory: true,
  destinationInventory: true,
  project: true,
  donation: { select: { id: true, status: true, createdAt: true } },
  items: { include: { item: true } },
  parcels: { include: { parcelTemplate: true } },
};

const executeInTransaction = async (data: CreateTransactionData, tx: Prisma.TransactionClient) => {
    // 1. Create the ledger record
    const transaction = await tx.inventoryTransaction.create({
      data: {
        transactionType: data.transactionType,
        ...(data.notes && { notes: data.notes }),
        ...(data.donationId && { donationId: data.donationId }),
        ...(data.projectId && { projectId: data.projectId }),
        ...(data.sourceInventoryId && { sourceInventoryId: data.sourceInventoryId }),
        ...(data.destinationInventoryId && { destinationInventoryId: data.destinationInventoryId }),
        createdById: data.createdById,
        items: {
          create: data.items.map((i) => ({ itemId: i.itemId, quantity: i.quantity })),
        },
        parcels: {
          create: data.parcels.map((p) => ({ parcelTemplateId: p.parcelTemplateId, quantity: p.quantity })),
        },
      },
      include: includeRelations,
    });

    // 2. Handle DECREMENTS (Source)
    if (data.sourceInventoryId) {
      for (const item of data.items) {
        await tx.inventoryItem.update({
          where: { inventoryId_itemId: { inventoryId: data.sourceInventoryId, itemId: item.itemId } },
          data: { quantity: { decrement: item.quantity } },
        });
      }
      for (const parcel of data.parcels) {
        await tx.inventoryParcel.update({
          where: { inventoryId_parcelTemplateId: { inventoryId: data.sourceInventoryId, parcelTemplateId: parcel.parcelTemplateId } },
          data: { quantity: { decrement: parcel.quantity } },
        });
      }
    }

    // 3. Handle INCREMENTS (Destination)
    if (data.destinationInventoryId) {
      for (const item of data.items) {
        await tx.inventoryItem.upsert({
          where: { inventoryId_itemId: { inventoryId: data.destinationInventoryId, itemId: item.itemId } },
          update: { quantity: { increment: item.quantity } },
          create: { inventoryId: data.destinationInventoryId, itemId: item.itemId, quantity: item.quantity },
        });
      }
      for (const parcel of data.parcels) {
        await tx.inventoryParcel.upsert({
          where: { inventoryId_parcelTemplateId: { inventoryId: data.destinationInventoryId, parcelTemplateId: parcel.parcelTemplateId } },
          update: { quantity: { increment: parcel.quantity } },
          create: { inventoryId: data.destinationInventoryId, parcelTemplateId: parcel.parcelTemplateId, quantity: parcel.quantity },
        });
      }
    }

    // 4. Project Allocation Logic (Increment ProjectParcel)
    if (data.transactionType === "PROJECT_ALLOCATION" && data.projectId) {
      for (const parcel of data.parcels) {
        await tx.projectParcel.upsert({
          where: { projectId_parcelTemplateId: { projectId: data.projectId, parcelTemplateId: parcel.parcelTemplateId } },
          update: {
            availableQuantity: { increment: parcel.quantity },
            status: "ACTIVE", // Wake it up if it was paused
          },
          create: {
            projectId: data.projectId,
            parcelTemplateId: parcel.parcelTemplateId,
            targetQuantity: parcel.quantity,
            availableQuantity: parcel.quantity,
            status: "ACTIVE",
          },
        });
      }
      // Wake up the project if it was Draft or Paused
      await tx.project.update({
        where: { id: data.projectId },
        data: { status: "ACTIVE" }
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