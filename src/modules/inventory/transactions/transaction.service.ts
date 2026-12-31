import { parseId } from "../../../common/utils/parseId.js";
import { recordAudit } from "../../../common/utils/audit.js";
import * as transactionRepository from "./transaction.repository.js";
import * as inventoryRepository from "../inventories/inventory.repository.js";
import * as projectRepository from "../../project/projects/project.repository.js";
import * as parcelAidRepository from "../../project/parcel-aids/parcel-aid.repository.js";
import { Prisma } from "../../../generated/prisma/client.js";
import { AuditAction, AuditEntityType, InventoryTransactionType } from "../../../generated/prisma/enums.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { prisma } from "../../../lib/prisma.js";
import type {
  CreateAdjustmentDto,
  CreateAllocationDto,
  CreatePackingDto,
  CreateTransactionData,
  CreateTransferDto,
  ListTransactionsQuery,
} from "./transaction.types.js";
import { buildPaginationMeta, getPagination } from "../../../common/utils/pagination.js";
import { AppError } from "../../../common/utils/AppError.js";

const transactionAuditActions: Record<InventoryTransactionType, AuditAction> = {
  [InventoryTransactionType.DONATION]: AuditAction.RECEIVE,
  [InventoryTransactionType.TRANSFER]: AuditAction.TRANSFER,
  [InventoryTransactionType.PROJECT_ALLOCATION]: AuditAction.PROCESS,
  [InventoryTransactionType.ADJUSTMENT]: AuditAction.PROCESS,
  [InventoryTransactionType.DISTRIBUTION]: AuditAction.DISTRIBUTE,
  [InventoryTransactionType.PACKING]: AuditAction.PROCESS,
};

type MovementDto = {
  notes?: string;
  items: { itemId: string; quantity: number }[];
  parcels: { parcelTemplateId: string; quantity: number }[];
  projectId?: string;
  sourceInventoryId?: string;
  destinationInventoryId?: string;
};

const toTransactionData = (
  transactionType: InventoryTransactionType,
  data: MovementDto,
  requestUser: AuthUser,
): CreateTransactionData => ({
  transactionType,
  ...(data.notes && { notes: data.notes }),
  ...(data.projectId && { projectId: parseId(data.projectId) }),
  ...(data.sourceInventoryId && { sourceInventoryId: parseId(data.sourceInventoryId) }),
  ...(data.destinationInventoryId && { destinationInventoryId: parseId(data.destinationInventoryId) }),
  createdById: parseId(requestUser.sub),
  items: data.items.map((item) => ({
    itemId: parseId(item.itemId),
    quantity: item.quantity })),
  parcels: data.parcels.map((parcel) => ({
    parcelTemplateId: parseId(parcel.parcelTemplateId),
    quantity: parcel.quantity,
  })),
});

const runCommand = async (
  transactionData: CreateTransactionData,
  requestUser: AuthUser,
  sourceInventoryOld: Awaited<ReturnType<typeof inventoryRepository.findById>> | undefined,
  destinationInventoryOld: Awaited<ReturnType<typeof inventoryRepository.findById>> | undefined,
  projectOld?: Awaited<ReturnType<typeof projectRepository.findById>>,
  projectParcelsOld: Awaited<ReturnType<typeof parcelAidRepository.findProjectParcels>> = [],
) => {
  const sourceInventoryId = transactionData.sourceInventoryId;
  const destinationInventoryId = transactionData.transactionType === InventoryTransactionType.PROJECT_ALLOCATION
    ? transactionData.destinationInventoryId ?? sourceInventoryId
    : transactionData.destinationInventoryId;
  const userId = parseId(requestUser.sub);

  return prisma.$transaction(async (tx) => {
    const createdTransaction = await transactionRepository.execute(transactionData, tx);
    const [sourceInventoryNew, destinationInventoryNew, projectNew, projectParcelsNew] = await Promise.all([
      sourceInventoryId ? inventoryRepository.findById(sourceInventoryId, tx) : undefined,
      destinationInventoryId ? inventoryRepository.findById(destinationInventoryId, tx) : undefined,
      projectOld ? projectRepository.findById(projectOld.id, tx) : undefined,
      projectOld ? parcelAidRepository.findProjectParcels(projectOld.id, undefined, tx) : [],
    ]);

    await recordAudit({
      userId,
      principalType: requestUser.principalType,
      action: transactionAuditActions[createdTransaction.transactionType],
      entityType: AuditEntityType.INVENTORY_TRANSACTION,
      entityId: createdTransaction.id,
      ...((sourceInventoryOld?.branchId ?? destinationInventoryOld?.branchId) !== undefined && {
        branchId: sourceInventoryOld?.branchId ?? destinationInventoryOld?.branchId,
      }),
      ...((projectOld?.id ?? transactionData.projectId) !== undefined && {
        projectId: projectOld?.id ?? transactionData.projectId,
      }),
      oldValues: {
        sourceInventory: sourceInventoryOld ?? null,
        destinationInventory: destinationInventoryOld ?? null,
        project: projectOld ?? null,
        projectParcels: projectParcelsOld,
      },
      newValues: {
        sourceInventory: sourceInventoryNew ?? null,
        destinationInventory: destinationInventoryNew ?? null,
        project: projectNew ?? null,
        projectParcels: projectParcelsNew,
        inventoryTransaction: createdTransaction,
      },
    }, tx);

    return createdTransaction;
  });
};

const requireActiveInventory = (
  inventory: Awaited<ReturnType<typeof inventoryRepository.findById>>,
  name: "Source" | "Destination",
) => {
  if (!inventory) throw new AppError(`${name} inventory not found`, 404);
  if (!inventory.isActive) throw new AppError(`${name} inventory is inactive`, 400);
};

export const createTransfer = async (data: CreateTransferDto, requestUser: AuthUser) => {
  const sourceInventoryId = parseId(data.sourceInventoryId);
  const destinationInventoryId = parseId(data.destinationInventoryId);
  if (sourceInventoryId === destinationInventoryId) {
    throw new AppError("Source and destination inventories must be different for a transfer", 400);
  }

  const [sourceInventoryOld, destinationInventoryOld] = await Promise.all([
    inventoryRepository.findById(sourceInventoryId),
    inventoryRepository.findById(destinationInventoryId),
  ]);
  requireActiveInventory(sourceInventoryOld, "Source");
  requireActiveInventory(destinationInventoryOld, "Destination");

  return runCommand(
    toTransactionData(InventoryTransactionType.TRANSFER, data, requestUser),
    requestUser,
    sourceInventoryOld,
    destinationInventoryOld,
  );
};

export const createAllocation = async (data: CreateAllocationDto, requestUser: AuthUser) => {
  const sourceInventoryId = parseId(data.sourceInventoryId);
  const destinationInventoryId = data.destinationInventoryId
    ? parseId(data.destinationInventoryId)
    : sourceInventoryId;
  const projectId = parseId(data.projectId);
  const [sourceInventoryOld, destinationInventoryOld, projectOld] = await Promise.all([
    inventoryRepository.findById(sourceInventoryId),
    inventoryRepository.findById(destinationInventoryId),
    projectRepository.findById(projectId),
  ]);

  requireActiveInventory(sourceInventoryOld, "Source");
  requireActiveInventory(destinationInventoryOld, "Destination");
  if (!projectOld) throw new AppError("Project not found", 404);
  const projectParcelsOld = await parcelAidRepository.findProjectParcels(projectId);

  return runCommand(
    toTransactionData(InventoryTransactionType.PROJECT_ALLOCATION, data, requestUser),
    requestUser,
    sourceInventoryOld,
    destinationInventoryOld,
    projectOld,
    projectParcelsOld,
  );
};

export const createAdjustment = async (data: CreateAdjustmentDto, requestUser: AuthUser) => {
  const destinationInventoryId = parseId(data.destinationInventoryId);
  const destinationInventoryOld = await inventoryRepository.findById(destinationInventoryId);
  if (!destinationInventoryOld) throw new AppError("Destination inventory not found", 404);

  return runCommand(
    toTransactionData(InventoryTransactionType.ADJUSTMENT, data, requestUser),
    requestUser,
    undefined,
    destinationInventoryOld,
  );
};

export const createPacking = async (data: CreatePackingDto, requestUser: AuthUser) => {
  const inventoryId = parseId(data.inventoryId);
  const parcelTemplateId = parseId(data.parcelTemplateId);
  const userId = parseId(requestUser.sub);

  return prisma.$transaction(async (tx) => {
    const parcelTemplate = await tx.parcelTemplate.findUnique({
      where: { id: parcelTemplateId },
      include: { parcelItems: { include: { item: true } } },
    });
    if (!parcelTemplate) throw new AppError("Parcel template not found", 404);
    if (parcelTemplate.parcelItems.length === 0) {
      throw new AppError("Parcel template has no items to pack", 400);
    }

    const inventory = await tx.inventory.findUnique({ where: { id: inventoryId } });
    if (!inventory) throw new AppError("Inventory not found", 404);
    if (!inventory.isActive) throw new AppError("Inventory is inactive", 400);

    await tx.$queryRaw`
      SELECT "id"
      FROM "inventories"
      WHERE "id" = ${inventoryId}
      FOR UPDATE
    `;

    const lockedInventory = await tx.inventory.findUnique({ where: { id: inventoryId } });
    if (!lockedInventory) throw new AppError("Inventory not found", 404);
    if (!lockedInventory.isActive) throw new AppError("Inventory is inactive", 400);

    const orderedParcelItems = [...parcelTemplate.parcelItems].sort((left, right) =>
      left.itemId < right.itemId ? -1 : left.itemId > right.itemId ? 1 : 0,
    );
    for (const parcelItem of orderedParcelItems) {
      await tx.$queryRaw`
        SELECT "item_id"
        FROM "inventory_items"
        WHERE "inventory_id" = ${inventoryId}
          AND "item_id" = ${parcelItem.itemId}
        FOR UPDATE
      `;
    }
    await tx.$queryRaw`
      SELECT "inventory_id"
      FROM "inventory_parcels"
      WHERE "inventory_id" = ${inventoryId}
        AND "parcel_template_id" = ${parcelTemplateId}
      FOR UPDATE
    `;

    const packQuantity = new Prisma.Decimal(data.quantityToPack);
    const itemMovements = orderedParcelItems.map((parcelItem) => ({
      itemId: parcelItem.itemId,
      itemName: parcelItem.item.name,
      quantity: parcelItem.quantity.mul(packQuantity),
    }));
    const oldInventoryItems = [];

    for (const movement of itemMovements) {
      const stock = await tx.inventoryItem.findUnique({
        where: { inventoryId_itemId: { inventoryId, itemId: movement.itemId } },
        include: { item: true },
      });
      if (!stock || stock.quantity.lessThan(movement.quantity)) {
        throw new AppError(`Insufficient loose stock for item ${movement.itemName}`, 400);
      }
      oldInventoryItems.push({
        itemId: movement.itemId.toString(),
        itemName: movement.itemName,
        quantity: stock.quantity.toString(),
      });
    }

    const oldInventoryParcel = await tx.inventoryParcel.findUnique({
      where: { inventoryId_parcelTemplateId: { inventoryId, parcelTemplateId } },
    });

    for (const movement of itemMovements) {
      await tx.inventoryItem.update({
        where: { inventoryId_itemId: { inventoryId, itemId: movement.itemId } },
        data: { quantity: { decrement: movement.quantity } },
      });
    }

    const inventoryParcel = await tx.inventoryParcel.upsert({
      where: { inventoryId_parcelTemplateId: { inventoryId, parcelTemplateId } },
      update: { quantity: { increment: data.quantityToPack } },
      create: { inventoryId, parcelTemplateId, quantity: data.quantityToPack },
    });

    const transaction = await tx.inventoryTransaction.create({
      data: {
        transactionType: InventoryTransactionType.PACKING,
        destinationInventoryId: inventoryId,
        createdById: userId,
        ...(data.notes !== undefined && { notes: data.notes }),
        items: {
          create: itemMovements.map((movement) => ({
            itemId: movement.itemId,
            quantity: movement.quantity,
          })),
        },
        parcels: {
          create: { parcelTemplateId, quantity: data.quantityToPack },
        },
      },
      include: {
        destinationInventory: true,
        items: { include: { item: true } },
        parcels: { include: { parcelTemplate: true } },
      },
    });

    const newInventoryItems = await Promise.all(itemMovements.map(async (movement) => {
      const stock = await tx.inventoryItem.findUnique({
        where: { inventoryId_itemId: { inventoryId, itemId: movement.itemId } },
      });
      if (!stock) throw new AppError("Packed inventory item could not be retrieved", 500);
      return {
        itemId: movement.itemId.toString(),
        itemName: movement.itemName,
        quantity: stock.quantity.toString(),
      };
    }));

    await recordAudit({
      userId,
      principalType: requestUser.principalType,
      action: transactionAuditActions[InventoryTransactionType.PACKING],
      entityType: AuditEntityType.INVENTORY_TRANSACTION,
      entityId: transaction.id,
      branchId: inventory.branchId,
      oldValues: {
        inventory: { id: inventoryId.toString(), name: inventory.name },
        inventoryItems: oldInventoryItems,
        inventoryParcel: oldInventoryParcel
          ? {
            parcelTemplateId: parcelTemplateId.toString(),
            quantity: oldInventoryParcel.quantity,
          }
          : null,
      },
      newValues: {
        inventory: { id: inventoryId.toString(), name: inventory.name },
        inventoryItems: newInventoryItems,
        inventoryParcel: {
          parcelTemplateId: parcelTemplateId.toString(),
          quantity: inventoryParcel.quantity,
        },
        inventoryTransaction: transaction,
      },
    }, tx);

    return transaction;
  });
};

export const list = async (query: ListTransactionsQuery) => {
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const filters = {
    ...(query.transactionType !== undefined && { transactionType: query.transactionType }),
    ...(query.search !== undefined && { search: query.search }),
  };
  const [data, total] = await Promise.all([
    transactionRepository.findMany(filters, skip, take),
    transactionRepository.count(filters),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

export const getById = async (id: string) => {
  const transaction = await transactionRepository.findById(parseId(id));
  if (!transaction) throw new AppError("Inventory Transaction not found", 404);
  return transaction;
};
