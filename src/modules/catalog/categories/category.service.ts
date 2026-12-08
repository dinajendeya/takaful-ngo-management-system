import { parseId } from "../../../common/utils/parseId.js";
import { AppError } from "../../../common/utils/AppError.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { AuditAction, AuditEntityType } from "../../../generated/prisma/enums.js";
import { prisma } from "../../../lib/prisma.js";
import { buildPaginationMeta, getPagination } from "../../../common/utils/pagination.js";
import * as categoryRepository from "./category.repository.js";
import type { CreateCategoryDto, ListCategoriesQuery, UpdateCategoryDto } from "./category.types.js";

export const create = async (data: CreateCategoryDto, requestUser: AuthUser) => {
  if (await categoryRepository.findByName(data.name)) {
    throw new AppError("A category with this name already exists", 409);
  }

  const userId = parseId(requestUser.sub);
  return prisma.$transaction(async (tx) => {
    const category = await categoryRepository.create({
      name: data.name,
      ...(data.description !== undefined && { description: data.description }),
    }, tx);
    await recordAudit({
      userId,
      principalType: requestUser.principalType,
      action: AuditAction.CREATE,
      entityType: AuditEntityType.CATEGORY,
      entityId: parseId(category.id.toString()),
      newValues: category,
    }, tx);
    return category;
  });
};

export const list = async (query: ListCategoriesQuery) => {
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const filters = {};
  const [data, total] = await Promise.all([
    categoryRepository.findMany(filters, skip, take),
    categoryRepository.count(filters),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

export const getById = async (id: string) => {
  const category = await categoryRepository.findById(parseId(id));
  if (!category) throw new AppError("Category not found", 404);
  return category;
};

export const update = async (id: string, data: UpdateCategoryDto, requestUser: AuthUser) => {
  const categoryId = parseId(id);
  const existing = await categoryRepository.findById(categoryId);
  if (!existing) throw new AppError("Category not found", 404);

  if (data.name !== undefined) {
    const duplicate = await categoryRepository.findByName(data.name);
    if (duplicate && duplicate.id !== categoryId) {
      throw new AppError("A category with this name already exists", 409);
    }
  }

  const userId = parseId(requestUser.sub);
  return prisma.$transaction(async (tx) => {
    const oldCategory = await categoryRepository.findById(categoryId, tx);
    if (!oldCategory) throw new AppError("Category not found", 404);
    const updatedCategory = await categoryRepository.update(categoryId, data, tx);
    await recordAudit({
      userId,
      principalType: requestUser.principalType,
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.CATEGORY,
      entityId: parseId(categoryId.toString()),
      oldValues: oldCategory,
      newValues: updatedCategory,
    }, tx);
    return updatedCategory;
  });
};

export const softDelete = async (id: string, requestUser: AuthUser) => {
  const categoryId = parseId(id);
  const userId = parseId(requestUser.sub);
  await prisma.$transaction(async (tx) => {
    const category = await categoryRepository.findById(categoryId, tx);
    if (!category) throw new AppError("Category not found", 404);

    const itemCount = await categoryRepository.countItemsInCategory(categoryId, tx);
    if (itemCount > 0) {
      throw new AppError("Cannot delete a category that still has items. Move or delete its items first.", 400);
    }

    const deletedCategory = await categoryRepository.softDelete(categoryId, tx);
    await recordAudit({
      userId,
      principalType: requestUser.principalType,
      action: AuditAction.DELETE,
      entityType: AuditEntityType.CATEGORY,
      entityId: parseId(categoryId.toString()),
      newValues: { deletedAt: deletedCategory.deletedAt?.toISOString() ?? null },
    }, tx);
  });
};