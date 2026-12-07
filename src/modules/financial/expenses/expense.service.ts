import { parseId } from "../../../common/utils/parseId.js";
import * as expenseRepository from "./expense.repository.js";
import * as transactionRepository from "../transactions/transaction.repository.js";
import * as accountRepository from "../accounts/account.repository.js";
import type { CreateExpenseDto, ListExpensesQuery } from "./expense.type.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { AuditAction, AuditEntityType, ExpenseCategoryEnum } from "../../../generated/prisma/enums.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { buildPaginationMeta, getPagination } from "../../../common/utils/pagination.js";

const accountSnapshot = async (id: bigint, tx: Prisma.TransactionClient) => {
  const account = await accountRepository.findById(id, tx);
  if (!account) throw new Error("Financial account not found");
  const [balance, totalReceived, totalSpent] = await Promise.all([
    accountRepository.calculateBalance(id, tx),
    accountRepository.calculateTotalReceived(id, tx),
    accountRepository.calculateTotalSpent(id, tx),
  ]);
  return { ...account, balance, totalReceived, totalSpent };
};

export const create = async (data: CreateExpenseDto, requestUser: AuthUser) => {
  if (
    data.category === ExpenseCategoryEnum.OTHER &&
    (data.description === undefined || data.description.trim().length === 0)
  ) {
    throw new Error("Description is required for OTHER expenses");
  }
  const financialAccountId = parseId(data.financialAccountId);
  const createdById = parseId(requestUser.sub);

  return expenseRepository.withTransaction(async (tx) => {
    await accountRepository.lockForPosting(financialAccountId, tx);
    const account = await accountRepository.findById(financialAccountId, tx);
    if (!account || !account.isActive) {
      throw new Error("Financial account not found or inactive");
    }

    const oldAccount = await accountSnapshot(financialAccountId, tx);
    if (oldAccount.balance.lessThan(data.amount)) {
      throw new Error("Insufficient funds");
    }

    const expense = await expenseRepository.create({
      category: data.category,
      amount: data.amount,
      financialAccountId,
      ...(data.description !== undefined && { description: data.description }),
      createdById,
    }, tx);
    const transaction = await transactionRepository.create({
      transactionType: "EXPENSE",
      amount: data.amount,
      currency: account.currency,
      sourceAccountId: financialAccountId,
      expenseCategoryId: expense.id,
      createdById,
    }, tx);
    const newAccount = await accountSnapshot(financialAccountId, tx);

    await recordAudit({
      userId: createdById,
      principalType: requestUser.principalType,
      action: AuditAction.EXPENSE,
      entityType: AuditEntityType.EXPENSE,
      entityId: expense.id,
      oldValues: {
        financialAccount: oldAccount,
      },
      newValues: {
        expense,
        financialTransaction: transaction,
        financialAccount: newAccount,
      },
    }, tx);

    return { ...expense, financialTransaction: transaction };
  });
};

export const list = async (query: ListExpensesQuery) => {
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const filters = {
    ...(query.category !== undefined && { category: query.category }),
    ...(query.financialAccountId !== undefined && { financialAccountId: parseId(query.financialAccountId) }),
    ...(query.createdById !== undefined && { createdById: parseId(query.createdById) }),
    ...(query.currency !== undefined && { currency: query.currency }),
    ...(query.after !== undefined && { after: query.after }),
    ...(query.before !== undefined && { before: query.before }),
  };
  const [data, total] = await Promise.all([
    expenseRepository.findMany(filters, query.sortBy, query.sortOrder, skip, take),
    expenseRepository.count(filters),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

export const getById = async (id: string) => {
  const expense = await expenseRepository.findById(parseId(id));
  if (!expense) throw new Error("Expense not found");
  return expense;
};
