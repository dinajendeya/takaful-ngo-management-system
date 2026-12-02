import { parseId } from "../../../common/utils/parseId.js";
import { recordAudit } from "../../../common/utils/audit.js";
import * as expenseRepository from "./expense.repository.js";
import * as transactionRepository from "../transactions/transaction.repository.js";
import type { CreateProjectExpenseDto, ListProjectExpensesQuery } from "./expense.types.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { AuditAction, AuditEntityType } from "../../../generated/prisma/enums.js";
import { prisma } from "../../../lib/prisma.js";
import { getPagination, buildPaginationMeta } from "../../../common/utils/pagination.js";

export const create = async (data: CreateProjectExpenseDto, requestUser: AuthUser) => {
  const projectTransactionId = parseId(data.projectTransactionId);
  const userId = parseId(requestUser.sub);

  return prisma.$transaction(async (tx) => {
    // 1. Fetch the project transaction to check balance
    const projectTransaction = await transactionRepository.findById(projectTransactionId, tx);
    if (!projectTransaction) throw new Error("Project transaction not found");

    // 2. Validate sufficient balance
    if (Number(projectTransaction.balance) < data.amount) {
      throw new Error(`Insufficient funds. Current balance is ${projectTransaction.balance} ${projectTransaction.currency}`);
    }

    // 3. Create the expense record
    const expense = await expenseRepository.create({
      projectTransactionId,
      category: data.category,
      amount: data.amount,
      ...(data.description && { description: data.description }),
      createdById: userId,
    }, tx);

    // 4. Deduct from the project transaction balance
    await transactionRepository.updateBalance(
      projectTransactionId,
      { Spent: data.amount, balance: -data.amount },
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
    ...(query.projectTransactionId && { projectTransactionId: parseId(query.projectTransactionId) }),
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