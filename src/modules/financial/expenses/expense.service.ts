import { parseId } from "../../../common/utils/parseId.js";
import * as expenseRepository from "./expense.repository.js";
import type { CreateExpenseDto, ListExpensesQuery, UpdateExpenseDto } from "./expense.type.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { prisma } from "../../../lib/prisma.js";
import { AuditAction, AuditEntityType } from "../../../generated/prisma/enums.js";
import { buildPaginationMeta, getPagination } from "../../../common/utils/pagination.js";

export const create = async (data: CreateExpenseDto, requestUser: AuthUser) => {
  if (await expenseRepository.findByName(data.name)) {
    throw new Error("An expense category with this name already exists");
  }
  return prisma.$transaction(async (tx) => {
    const category = await expenseRepository.create(data, tx);
    await recordAudit({
      userId: parseId(requestUser.sub),
      principalType: requestUser.principalType,
      action: AuditAction.CREATE,
      entityType: AuditEntityType.EXPENSE_CATEGORY,
      entityId: category.id,
      newValues: category,
    }, tx);
    return category;
  });
};

export const list = async (query: ListExpensesQuery) => {
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const filters = { ...(query.search !== undefined && { search: query.search }) };
  const [data, total] = await Promise.all([
    expenseRepository.findMany(filters, skip, take),
    expenseRepository.count(filters),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

export const getById = async (id: string) => {
  const category = await expenseRepository.findById(parseId(id));
  if (!category) throw new Error("Expense category not found");
  return category;
};

export const update = async (id: string, data: UpdateExpenseDto, requestUser: AuthUser) => {
  const categoryId = parseId(id);
  if (data.name) {
    const existing = await expenseRepository.findByName(data.name);
    if (existing && existing.id !== categoryId) {
      throw new Error("An expense category with this name already exists");
    }
  }
  return prisma.$transaction(async (tx) => {
    const oldCategory = await expenseRepository.findById(categoryId, tx);
    if (!oldCategory) throw new Error("Expense category not found");
    const updatedCategory = await expenseRepository.update(categoryId, data, tx);
    await recordAudit({
      userId: parseId(requestUser.sub),
      principalType: requestUser.principalType,
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.EXPENSE_CATEGORY,
      entityId: categoryId,
      oldValues: oldCategory,
      newValues: updatedCategory,
    }, tx);
    return updatedCategory;
  });
};