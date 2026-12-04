import { parseId } from "../../../common/utils/parseId.js";
import { recordAudit } from "../../../common/utils/audit.js";
import * as inventoryRepository from "./inventory.repository.js";
import * as branchRepository from "../../branches/branch.repository.js";
import type { CreateInventoryDto, ListInventoriesQuery, UpdateInventoryDto } from "./inventory.types.js";
import { AuditAction, AuditEntityType, UserRole } from "../../../generated/prisma/enums.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { prisma } from "../../../lib/prisma.js";
import { buildPaginationMeta, getPagination } from "../../../common/utils/pagination.js";

export const create = async (data: CreateInventoryDto, requestUser: AuthUser) => {
  const branchId = parseId(data.branchId);
  
  // SECURITY: Branch managers can only create inventories in THEIR branch
  if (requestUser.role === UserRole.BRANCH_MANAGER && requestUser.branchId !== data.branchId) {
    throw new Error("You can only create inventories for your own branch");
  }

  if (!(await branchRepository.findById(branchId))) {
    throw new Error("Branch not found");
  }

  if (await inventoryRepository.findByNameAndBranch(branchId, data.name)) {
    throw new Error("An inventory with this name already exists in this branch");
  }

  const userId = parseId(requestUser.sub);
  return prisma.$transaction(async (tx) => {
    const inventory = await inventoryRepository.create({
      name: data.name,
      branchId,
      createdById: userId,
      ...(data.location !== undefined && { location: data.location }),
    }, tx);
    await recordAudit({
      userId,
      principalType: requestUser.principalType,
      action: AuditAction.CREATE,
      entityType: AuditEntityType.INVENTORY,
      entityId: parseId(inventory.id.toString()),
      newValues: inventory,
    }, tx);
    return inventory;
  });
};

export const list = async (requestUser: AuthUser, query: ListInventoriesQuery) => {
  // SECURITY: If Branch Manager, force filter to their branch. Admin sees all.
  const branchFilter = requestUser.role === UserRole.BRANCH_MANAGER && requestUser.branchId 
    ? parseId(requestUser.branchId) 
    : undefined;
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const filters = {
    ...(branchFilter !== undefined && { branchId: branchFilter }),
    ...(query.search !== undefined && { search: query.search }),
  };
  const [data, total] = await Promise.all([
    inventoryRepository.findMany(filters, skip, take),
    inventoryRepository.count(filters),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

export const getById = async (id: string, requestUser: AuthUser) => {
  const inventory = await inventoryRepository.findById(parseId(id));
  if (!inventory) throw new Error("Inventory not found");

  // SECURITY: Ensure Branch Manager can't view another branch's inventory by guessing the ID
  if (requestUser.role === UserRole.BRANCH_MANAGER && inventory.branchId.toString() !== requestUser.branchId) {
    throw new Error("Unauthorized to access this inventory");
  }

  return inventory;
};

export const getStock = async (id: string, requestUser: AuthUser) => {
  const inventoryId = parseId(id);
  const inventory = await inventoryRepository.findById(inventoryId);
  
  if (!inventory) throw new Error("Inventory not found");
  
  if (requestUser.role === UserRole.BRANCH_MANAGER && inventory.branchId.toString() !== requestUser.branchId) {
    throw new Error("Unauthorized to access this inventory");
  }
  
  const [items, parcels] = await Promise.all([
    inventoryRepository.getInventoryItems(inventoryId),
    inventoryRepository.getInventoryParcels(inventoryId)
  ]);

  return { items, parcels };
};

export const update = async (id: string, data: UpdateInventoryDto, requestUser: AuthUser) => {
  const inventoryId = parseId(id);
  const oldInventory = await inventoryRepository.findById(inventoryId);
  if (!oldInventory) throw new Error("Inventory not found");

  if (requestUser.role === UserRole.BRANCH_MANAGER && oldInventory.branchId.toString() !== requestUser.branchId) {
    throw new Error("Unauthorized to update this inventory");
  }

  if (data.name !== undefined) {
    const duplicate = await inventoryRepository.findByNameAndBranch(oldInventory.branchId, data.name);
    if (duplicate && duplicate.id !== inventoryId) {
      throw new Error("An inventory with this name already exists in this branch");
    }
  }

  const userId = parseId(requestUser.sub);
  return prisma.$transaction(async (tx) => {
    const updatedInventory = await inventoryRepository.update(inventoryId, data, tx);
    await recordAudit({
      userId,
      principalType: requestUser.principalType,
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.INVENTORY,
      entityId: parseId(inventoryId.toString()),
      oldValues: oldInventory,
      newValues: updatedInventory,
    }, tx);
    return updatedInventory;
  });
};

export const deactivate = async (id: string, requestUser: AuthUser) => {
  const inventoryId = parseId(id);
  const existing = await inventoryRepository.findById(inventoryId);
  if (!existing) throw new Error("Inventory not found");

  if (requestUser.role === UserRole.BRANCH_MANAGER && existing.branchId.toString() !== requestUser.branchId) {
    throw new Error("Unauthorized to delete this inventory");
  }

  const userId = parseId(requestUser.sub);
  await prisma.$transaction(async (tx) => {
    const oldInventory = await inventoryRepository.findById(inventoryId, tx);
    if (!oldInventory) throw new Error("Inventory not found");
    const deactivatedInventory = await inventoryRepository.deactivate(inventoryId, tx);
    await recordAudit({
      userId,
      principalType: requestUser.principalType,
      action: AuditAction.DEACTIVATE,
      entityType: AuditEntityType.INVENTORY,
      entityId: parseId(inventoryId.toString()),
      oldValues: { isActive: oldInventory.isActive },
      newValues: { isActive: deactivatedInventory.isActive },
    }, tx);
  });
};