import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { InventoryTransactionType, ProjectParcelStatus, ProjectStatus } from "../../../generated/prisma/enums.js";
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
  const destinationInventoryId = data.transactionType === InventoryTransactionType.PROJECT_ALLOCATION
    ? data.destinationInventoryId ?? data.sourceInventoryId
    : data.destinationInventoryId;
  const preserveSourceStock = data.transactionType === InventoryTransactionType.PROJECT_ALLOCATION
    && data.sourceInventoryId === destinationInventoryId;
  const projectParcels = new Map<string, { id: bigint; status: ProjectParcelStatus }>();

  if (data.transactionType === InventoryTransactionType.PROJECT_ALLOCATION) {
    if (!data.projectId || !data.sourceInventoryId || !destinationInventoryId) {
      throw new Error("Project, source inventory, and destination inventory are required for project allocation");
    }
    const project = await tx.project.findUnique({
      where: { id: data.projectId },
      select: { id: true, status: true },
    });
    if (!project) throw new Error("Project not found");
    if (project.status === ProjectStatus.CANCELLED || project.status === ProjectStatus.COMPLETED) {
      throw new Error("Inventory cannot be allocated to a completed or cancelled project");
    }

    const orderedParcels = [...data.parcels].sort((a, b) =>
      a.parcelTemplateId < b.parcelTemplateId ? -1 : a.parcelTemplateId > b.parcelTemplateId ? 1 : 0,
    );
    for (const parcel of orderedParcels) {
      await tx.$queryRaw`
        SELECT "id"
        FROM "project_parcels"
        WHERE "project_id" = ${data.projectId}
          AND "parcel_template_id" = ${parcel.parcelTemplateId}
        FOR UPDATE
      `;
      const projectParcel = await tx.projectParcel.findUnique({
        where: {
          projectId_parcelTemplateId: {
            projectId: data.projectId,
            parcelTemplateId: parcel.parcelTemplateId,
          },
        },
        select: { id: true, status: true },
      });
      if (!projectParcel) throw new Error("Parcel is not configured for the selected project");
      if (
        projectParcel.status === ProjectParcelStatus.CANCELLED
        || projectParcel.status === ProjectParcelStatus.COMPLETED
      ) {
        throw new Error("Inventory cannot be allocated to a completed or cancelled project parcel");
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
        throw new Error(`Insufficient stock for item ID ${item.itemId}`);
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
      const allocated = await tx.projectParcelAllocation.aggregate({
        where: {
          inventoryId: data.sourceInventoryId,
          projectParcel: { is: { parcelTemplateId: parcel.parcelTemplateId } },
        },
        _sum: { availableQuantity: true },
      });
      const unallocatedQuantity = (stock?.quantity ?? 0) - (allocated._sum.availableQuantity ?? 0);
      if (!stock || unallocatedQuantity < parcel.quantity) {
        throw new Error(`Insufficient unallocated stock for parcel ID ${parcel.parcelTemplateId}`);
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
      if (!projectParcel) throw new Error("Project parcel was not locked for allocation");
      await tx.projectParcelAllocation.upsert({
        where: {
          projectParcelId_inventoryId: {
            projectParcelId: projectParcel.id,
            inventoryId: destinationInventoryId,
          },
        },
        update: { availableQuantity: { increment: parcel.quantity } },
        create: {
          projectParcelId: projectParcel.id,
          inventoryId: destinationInventoryId,
          availableQuantity: parcel.quantity,
        },
      });
      await tx.projectParcel.update({
        where: { id: projectParcel.id },
        data: { status: ProjectParcelStatus.ACTIVE },
      });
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