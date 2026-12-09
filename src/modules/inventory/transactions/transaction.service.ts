import { parseId } from "../../../common/utils/parseId.js";
import { recordAudit } from "../../../common/utils/audit.js";
import * as transactionRepository from "./transaction.repository.js";
import * as inventoryRepository from "../inventories/inventory.repository.js";
import * as projectRepository from "../../project/projects/project.repository.js";
import * as parcelAidRepository from "../../project/parcel-aids/parcel-aid.repository.js";
import { AuditAction, AuditEntityType, InventoryTransactionType } from "../../../generated/prisma/enums.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { prisma } from "../../../lib/prisma.js";
import type {
  CreateAdjustmentDto,
  CreateAllocationDto,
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
  items: data.items.map((item) => ({ itemId: parseId(item.itemId), quantity: item.quantity })),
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
