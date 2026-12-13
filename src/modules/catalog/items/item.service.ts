import { parseId } from "../../../common/utils/parseId.js";
import { AppError } from "../../../common/utils/AppError.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { AuditAction, AuditEntityType } from "../../../generated/prisma/enums.js";
import { prisma } from "../../../lib/prisma.js";
import { buildPaginationMeta, getPagination } from "../../../common/utils/pagination.js";
import * as itemRepository from "./item.repository.js";
import * as categoryRepository from "../categories/category.repository.js";
import type { CreateItemDto, UpdateItemDto, ListItemsQuery } from "./item.types.js";

const ensureCategoryExists = async (categoryId: bigint) => {
  if (!(await categoryRepository.findById(categoryId))) {
    throw new AppError("Category not found", 404);
  }
};

export const create = async (data: CreateItemDto, requestUser: AuthUser) => {
  const categoryId = parseId(data.categoryId);
  await ensureCategoryExists(categoryId);
  
  if (await itemRepository.findByNameAndCategory(categoryId, data.name)) {
    throw new AppError("An item with this name already exists in this category", 409);
  }

  const userId = parseId(requestUser.sub);
  return prisma.$transaction(async (tx) => {
    const item = await itemRepository.create({
      categoryId,
      name: data.name,
      unit: data.unit,
      ...(data.description !== undefined && { description: data.description }),
    }, tx);
    await recordAudit({
      userId,
      principalType: requestUser.principalType,
      action: AuditAction.CREATE,
      entityType: AuditEntityType.ITEM,
      entityId: parseId(item.id.toString()),
      newValues: item,
    }, tx);
    return item;
  });
};

export const getById = async (id: string) => {
  const item = await itemRepository.findById(parseId(id));
  if (!item) throw new AppError("Item not found", 404);
  return item;
};

export const list = async (query: ListItemsQuery) => {
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const filters = {
    ...(query.categoryId !== undefined && { categoryId: parseId(query.categoryId) }),
    ...(query.search !== undefined && { search: query.search }),
    includeDeleted: query.includeDeleted ?? false,
  };

  const [data, total] = await Promise.all([
    itemRepository.findMany(filters, skip, take),
    itemRepository.count(filters),
  ]);

  return { data, meta: buildPaginationMeta(total, page, limit) };
};

export const update = async (id: string, data: UpdateItemDto, requestUser: AuthUser) => {
  const itemId = parseId(id);
  const existing = await itemRepository.findById(itemId);
  if (!existing) throw new AppError("Item not found", 404);

  const nextCategoryId = data.categoryId !== undefined ? parseId(data.categoryId) : existing.categoryId;
  if (data.categoryId !== undefined) await ensureCategoryExists(nextCategoryId);

  if (data.name !== undefined) {
    const duplicate = await itemRepository.findByNameAndCategory(nextCategoryId, data.name);
    if (duplicate && duplicate.id !== itemId) {
      throw new AppError("An item with this name already exists in this category", 409);
    }
  }

  const userId = parseId(requestUser.sub);
  return prisma.$transaction(async (tx) => {
    const oldItem = await itemRepository.findById(itemId, tx);
    if (!oldItem) throw new AppError("Item not found", 404);
    const updatedItem = await itemRepository.update(itemId, {
      ...(data.categoryId !== undefined && { categoryId: nextCategoryId }),
      ...(data.name !== undefined && { name: data.name }),
      ...(data.unit !== undefined && { unit: data.unit }),
      ...(data.description !== undefined && { description: data.description }),
    }, tx);
    await recordAudit({
      userId,
      principalType: requestUser.principalType,
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.ITEM,
      entityId: parseId(itemId.toString()),
      oldValues: oldItem,
      newValues: updatedItem,
    }, tx);
    return updatedItem;
  });
};

export const softDelete = async (id: string, requestUser: AuthUser) => {
  const itemId = parseId(id);
  const userId = parseId(requestUser.sub);
  await prisma.$transaction(async (tx) => {
    const item = await itemRepository.findById(itemId, tx);
    if (!item) throw new AppError("Item not found", 404);
    const deletedItem = await itemRepository.softDelete(itemId, tx);
    await recordAudit({
      userId,
      principalType: requestUser.principalType,
      action: AuditAction.DELETE,
      entityType: AuditEntityType.ITEM,
      entityId: parseId(itemId.toString()),
      oldValues: { deletedAt: item.deletedAt?.toISOString() ?? null },
      newValues: { deletedAt: deletedItem.deletedAt?.toISOString() ?? null },
    }, tx);
  });
};

export const restore = async (id: string, requestUser: AuthUser) => {
  const itemId = parseId(id);
  const userId = parseId(requestUser.sub);
  return prisma.$transaction(async (tx) => {
    const existing = await itemRepository.findById(itemId, tx);
    if (!existing) throw new AppError("Item not found", 404);
    if (existing.deletedAt !== null) {
      const conflictingItem = await itemRepository.findByNameAndCategory(
        existing.categoryId,
        existing.name,
        tx,
      );
      if (conflictingItem && conflictingItem.id !== existing.id) {
        throw new AppError(
          "An active item with this name already exists in this category",
          409,
        );
      }
    }
    const item = await itemRepository.restore(itemId, tx);
    await recordAudit({
      userId,
      principalType: requestUser.principalType,
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.ITEM,
      entityId: parseId(itemId.toString()),
      oldValues: { deletedAt: existing.deletedAt?.toISOString() ?? null },
      newValues: { deletedAt: null },
    }, tx);
    return item;
  });
};