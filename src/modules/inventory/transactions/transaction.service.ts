import { parseId } from "../../../common/utils/parseId.js";
import { recordAudit } from "../../../common/utils/audit.js";
import * as transactionRepository from "./transaction.repository.js";
import * as inventoryRepository from "../inventories/inventory.repository.js";
import { findById } from "../../project/projects/project.repository.js";
import { AuditAction, AuditEntityType, InventoryTransactionType } from "../../../generated/prisma/enums.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { prisma } from "../../../lib/prisma.js";
import type { CreateTransactionDto, ListTransactionsQuery } from "./transaction.types.js";
import { buildPaginationMeta, getPagination } from "../../../common/utils/pagination.js";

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

  // 1. Fetch "Old" state for the Audit Log
  const sourceInventoryOld = data.sourceInventoryId ? await inventoryRepository.findById(parseId(data.sourceInventoryId)) : undefined;
  const destinationInventoryOld = data.destinationInventoryId ? await inventoryRepository.findById(parseId(data.destinationInventoryId)) : undefined;

  let projectOld: any;
  if (data.transactionType === InventoryTransactionType.PROJECT_ALLOCATION) {
    if (!sourceInventoryOld) throw new Error("Source inventory not found");
    projectOld = data.projectId ? await findById(parseId(data.projectId)) : undefined;
    if (!projectOld) throw new Error("Project is required if the transaction type is allocation");
  }

  if (data.transactionType === InventoryTransactionType.TRANSFER) {
    if (!sourceInventoryOld) throw new Error("Source inventory not found");
    if (!destinationInventoryOld) throw new Error("Destination inventory not found");
  }

  if (data.transactionType === InventoryTransactionType.ADJUSTMENT) {
    if (!destinationInventoryOld) throw new Error("Destination inventory not found");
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

  // 3. Execute Transaction & Audit
  return prisma.$transaction(async (tx) => {
    const createdTransaction = await transactionRepository.execute(transactionData, tx);
    
    await recordAudit({
      userId,
      principalType: requestUser.principalType,
      action: transactionAuditActions[createdTransaction.transactionType],
      entityType: AuditEntityType.INVENTORY_TRANSACTION,
      entityId: createdTransaction.id,
      // Capture the pre-fetched relations as the "old" state
      oldValues: {
        sourceInventory: sourceInventoryOld ?? null,
        destinationInventory: destinationInventoryOld ?? null,
        project: projectOld ?? null,
      },
      // Capture the WHOLE created transaction (including nested items, parcels, and relations)
      newValues: createdTransaction,
    }, tx);
    
    return createdTransaction;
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
  if (!transaction) throw new Error("Inventory Transaction not found");
  return transaction;
};