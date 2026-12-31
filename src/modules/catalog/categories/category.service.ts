import { parseId } from "../../../common/utils/parseId.js";
import { AppError } from "../../../common/utils/AppError.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { AuditAction, AuditEntityType } from "../../../generated/prisma/enums.js";
import { prisma } from "../../../lib/prisma.js";
import { buildPaginationMeta, getPagination } from "../../../common/utils/pagination.js";
import * as categoryRepository from "./category.repository.js";
import type { ListCategoriesQuery, UpdateCategoryDto } from "./category.types.js";

const withStatistics = <T extends {
  _count: { items: number; parcelTemplates: number };
}>(category: T) => {
  const { _count, ...details } = category;
  return {
    ...details,
    itemsCount: _count.items,
    parcelTemplatesCount: _count.parcelTemplates,
  };
};

export const list = async (query: ListCategoriesQuery) => {
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const [data, total] = await Promise.all([
    categoryRepository.findMany(skip, take),
    categoryRepository.count(),
  ]);
  return {
    data: data.map(withStatistics),
    meta: buildPaginationMeta(total, page, limit),
  };
};

export const getById = async (id: string) => {
  const category = await categoryRepository.findById(parseId(id));
  if (!category) throw new AppError("Category not found", 404);
  return withStatistics(category);
};

export const update = async (id: string, data: UpdateCategoryDto, requestUser: AuthUser) => {
  const categoryId = parseId(id);
  const existing = await categoryRepository.findById(categoryId);
  if (!existing) throw new AppError("Category not found", 404);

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

    const [itemCount, parcelTemplateCount] = await Promise.all([
      categoryRepository.countItemsInCategory(categoryId, tx),
      categoryRepository.countParcelTemplatesInCategory(categoryId, tx),
    ]);
    if (itemCount > 0 || parcelTemplateCount > 0) {
      throw new AppError(
        "Cannot delete a category with associated items or parcel templates",
        409,
      );
    }

    const deletedCategory = await categoryRepository.softDelete(categoryId, tx);
    await recordAudit({
      userId,
      principalType: requestUser.principalType,
      action: AuditAction.DELETE,
      entityType: AuditEntityType.CATEGORY,
      entityId: parseId(categoryId.toString()),
      oldValues: { deletedAt: category.deletedAt?.toISOString() ?? null },
      newValues: { deletedAt: deletedCategory.deletedAt?.toISOString() ?? null },
    }, tx);
  });
};