import { parseId } from "../../../common/utils/parseId.js";
import { recordAudit } from "../../../common/utils/audit.js";
import * as transactionRepository from "./transaction.repository.js";
import * as inventoryRepository from "../inventories/inventory.repository.js";
import { AuditAction, AuditEntityType, InventoryTransactionType } from "../../../generated/prisma/enums.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { prisma } from "../../../lib/prisma.js";
import type { CreateTransactionDto } from "./transaction.types.js";

const transactionAuditActions: Record<InventoryTransactionType, AuditAction> = {
  [InventoryTransactionType.DONATION]: AuditAction.RECEIVE,
  [InventoryTransactionType.TRANSFER]: AuditAction.TRANSFER,
  [InventoryTransactionType.PROJECT_ALLOCATION]: AuditAction.PROCESS,
  [InventoryTransactionType.ADJUSTMENT]: AuditAction.PROCESS,
};

export const create = async (
  data: CreateTransactionDto,
  createdById: string,
  requestUser: AuthUser,
) => {
  if (data.transactionType === InventoryTransactionType.DONATION) {
    throw new Error("Use the donation receive endpoint to process donated inventory");
  }

  // 1. Verify Inventories exist
  if (data.sourceInventoryId && !(await inventoryRepository.findById(parseId(data.sourceInventoryId)))) {
    throw new Error("Source inventory not found");
  }
  if (data.destinationInventoryId && !(await inventoryRepository.findById(parseId(data.destinationInventoryId)))) {
    throw new Error("Destination inventory not found");
  }

  // 2. Verify enough stock exists in source
  if (data.sourceInventoryId) {
    for (const item of data.items) {
      const stock = await inventoryRepository.getInventoryItem(parseId(data.sourceInventoryId), parseId(item.itemId));
      if (!stock || Number(stock.quantity) < item.quantity) {
        throw new Error(`Insufficient stock for item ID ${item.itemId}`);
      }
    }
    for (const parcel of data.parcels) {
      const stock = await inventoryRepository.getInventoryParcel(parseId(data.sourceInventoryId), parseId(parcel.parcelTemplateId));
      if (!stock || stock.quantity < parcel.quantity) {
        throw new Error(`Insufficient stock for parcel ID ${parcel.parcelTemplateId}`);
      }
    }
  }

  // 3. Execute Transaction
  const transactionData = {
    transactionType: data.transactionType as InventoryTransactionType,
    ...(data.notes && { notes: data.notes }),
    ...(data.donationId && { donationId: parseId(data.donationId) }),
    ...(data.projectId && { projectId: parseId(data.projectId) }),
    ...(data.sourceInventoryId && { sourceInventoryId: parseId(data.sourceInventoryId) }),
    ...(data.destinationInventoryId && { destinationInventoryId: parseId(data.destinationInventoryId) }),
    createdById: parseId(createdById),
    items: data.items.map((i) => ({ itemId: parseId(i.itemId), quantity: i.quantity })),
    parcels: data.parcels.map((p) => ({ parcelTemplateId: parseId(p.parcelTemplateId), quantity: p.quantity })),
  };
  const userId = parseId(requestUser.sub);
  return prisma.$transaction(async (tx) => {
    const createdTransaction = await transactionRepository.execute(transactionData, tx);
    await recordAudit({
      userId,
      action: transactionAuditActions[createdTransaction.transactionType],
      entityType: AuditEntityType.INVENTORY_TRANSACTION,
      entityId: parseId(createdTransaction.id.toString()),
      newValues: {
        type: createdTransaction.transactionType,
        sourceInventoryId: createdTransaction.sourceInventoryId?.toString() ?? null,
        destinationInventoryId: createdTransaction.destinationInventoryId?.toString() ?? null,
      },
    }, tx);
    return createdTransaction;
  });
};

export const list = async () => {
  return transactionRepository.findMany();
};

export const getById = async (id: string) => {
  const transaction = await transactionRepository.findById(parseId(id));
  if (!transaction) throw new Error("Inventory Transaction not found");
  return transaction;
};