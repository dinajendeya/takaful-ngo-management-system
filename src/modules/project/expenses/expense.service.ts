import { parseId } from "../../../common/utils/parseId.js";
import { recordAudit } from "../../../common/utils/audit.js";
import * as expenseRepository from "./expense.repository.js";
import * as fundRepository from "../funds/fund.repository.js";
import type { CreateProjectExpenseDto, ListProjectExpensesQuery } from "./expense.types.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { AuditAction, AuditEntityType } from "../../../generated/prisma/enums.js";
import { prisma } from "../../../lib/prisma.js";
import { getPagination, buildPaginationMeta } from "../../../common/utils/pagination.js";

export const create = async (data: CreateProjectExpenseDto, requestUser: AuthUser) => {
  const projectFundId = parseId(data.projectFundId);
  const userId = parseId(requestUser.sub);

  return prisma.$transaction(async (tx) => {
    // 1. Fetch the fund to check balance
    const fund = await fundRepository.findById(projectFundId, tx);
    if (!fund) throw new Error("Project Fund not found");

    // 2. Validate sufficient balance
    if (Number(fund.balance) < data.amount) {
      throw new Error(`Insufficient funds. Current balance is ${fund.balance} ${fund.currency}`);
    }

    // 3. Create the expense record
    const expense = await expenseRepository.create({
      projectFundId,
      category: data.category,
      amount: data.amount,
      ...(data.description && { description: data.description }),
      createdById: userId,
    }, tx);

    // 4. Deduct from the Project Fund
    await fundRepository.updateBalance(
      projectFundId, 
      { totalSpent: data.amount, balance: -data.amount }, 
      tx
    );

    // 5. Audit Log
    await recordAudit({
      userId,
      action: AuditAction.PROCESS, // Or add "EXPENSE" to your AuditAction enum
      entityType: AuditEntityType.PROJECT_EXPENSE, // Add this to your enum
      entityId: expense.id,
      newValues: expense,
    }, tx);

    return expense;
  });
};

export const list = async (query: ListProjectExpensesQuery) => {
  const filters = {
    ...(query.projectFundId && { projectFundId: parseId(query.projectFundId) }),
    ...(query.category && { category: query.category }),
  };
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const [data, total] = await Promise.all([
    expenseRepository.findMany(filters, skip, take),
    expenseRepository.count(filters),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

export const getById = async (id: string) => {
  const expense = await expenseRepository.findById(parseId(id));
  if (!expense) throw new Error("Project Expense not found");
  return expense;
};