import { parseId } from "../../../common/utils/parseId.js";
import { recordAudit } from "../../../common/utils/audit.js";
import * as transactionRepository from "./transaction.repository.js";
import * as inventoryRepository from "../inventories/inventory.repository.js";
import * as projectRepository from "../../project/projects/project.repository.js";
import * as parcelAidRepository from "../../project/parcel-aids/parcel-aid.repository.js";
import { AuditAction, AuditEntityType, InventoryTransactionType } from "../../../generated/prisma/enums.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { prisma } from "../../../lib/prisma.js";
import type { CreateTransactionDto, ListTransactionsQuery } from "./transaction.types.js";
import { buildPaginationMeta, getPagination } from "../../../common/utils/pagination.js";
import { AppError } from "../../../common/utils/AppError.js";

const transactionAuditActions: Record<InventoryTransactionType, AuditAction> = {
  [InventoryTransactionType.DONATION]: AuditAction.RECEIVE,
  [InventoryTransactionType.TRANSFER]: AuditAction.TRANSFER,
  [InventoryTransactionType.PROJECT_ALLOCATION]: AuditAction.PROCESS,
  [InventoryTransactionType.ADJUSTMENT]: AuditAction.PROCESS,
  [InventoryTransactionType.DISTRIBUTION]: AuditAction.DISTRIBUTE,
};

export const create = async (
  data: CreateTransactionDto,
  createdById: string,
  requestUser: AuthUser,
) => {
  if (data.transactionType === InventoryTransactionType.DONATION) {
    throw new AppError("Use the donation receive endpoint to process donated inventory", 400);
  }
  if (data.transactionType === InventoryTransactionType.DISTRIBUTION) {
    throw new AppError("Use the parcel distribution endpoint to process distributions", 400);
  }

  const sourceInventoryId = data.sourceInventoryId ? parseId(data.sourceInventoryId) : undefined;
  const destinationInventoryId = data.destinationInventoryId
    ? parseId(data.destinationInventoryId)
    : data.transactionType === InventoryTransactionType.PROJECT_ALLOCATION
      ? sourceInventoryId
      : undefined;

  // 1. Fetch "Old" state for the Audit Log
  const sourceInventoryOld = sourceInventoryId ? await inventoryRepository.findById(sourceInventoryId) : undefined;
  const destinationInventoryOld = destinationInventoryId ? await inventoryRepository.findById(destinationInventoryId) : undefined;

  let projectOld: Awaited<ReturnType<typeof projectRepository.findById>> | undefined;
  let projectParcelsOld: Awaited<ReturnType<typeof parcelAidRepository.findProjectParcels>> = [];
  if (data.transactionType === InventoryTransactionType.PROJECT_ALLOCATION) {
    if (!sourceInventoryOld) throw new AppError("Source inventory not found", 404);
    if (!sourceInventoryOld.isActive) throw new AppError("Source inventory is inactive", 400);
    if (!destinationInventoryOld) throw new AppError("Destination inventory not found", 404);
    if (!destinationInventoryOld.isActive) throw new AppError("Destination inventory is inactive", 400);
    projectOld = data.projectId ? await projectRepository.findById(parseId(data.projectId)) : undefined;
    if (!projectOld) throw new AppError("Project not found", 404);
    projectParcelsOld = await parcelAidRepository.findProjectParcels(projectOld.id);
  }

  if (data.transactionType === InventoryTransactionType.TRANSFER) {
    if (!sourceInventoryOld) throw new AppError("Source inventory not found", 404);
    if (!destinationInventoryOld) throw new AppError("Destination inventory not found", 404);
  }

  if (data.transactionType === InventoryTransactionType.ADJUSTMENT) {
    if (!destinationInventoryOld) throw new AppError("Destination inventory not found", 404);
  }
    
  const transactionData = {
    transactionType: data.transactionType as InventoryTransactionType,
    ...(data.notes && { notes: data.notes }),
    ...(data.donationId && { donationId: parseId(data.donationId) }),
    ...(data.projectId && { projectId: parseId(data.projectId) }),
    ...(sourceInventoryId && { sourceInventoryId }),
    ...(destinationInventoryId && { destinationInventoryId }),
    createdById: parseId(createdById),
    items: data.items.map((i) => ({ itemId: parseId(i.itemId), quantity: i.quantity })),
    parcels: data.parcels.map((p) => ({ parcelTemplateId: parseId(p.parcelTemplateId), quantity: p.quantity })),
  };

  const userId = parseId(requestUser.sub);

  // 3. Execute Transaction & Audit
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
      // Capture the pre-fetched relations as the "old" state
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