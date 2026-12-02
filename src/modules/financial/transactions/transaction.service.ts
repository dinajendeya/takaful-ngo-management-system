import { parseId } from "../../../common/utils/parseId.js";
import * as transactionRepository from "./transaction.repository.js";
import * as accountRepository from "../accounts/account.repository.js";
import * as expenseRepository from "../expenses/expense.repository.js";
import * as projectRepository from "../../project/projects/project.repository.js";
import type { CreateTransactionDto, ListTransactionsQuery } from "./transaction.type.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { prisma } from "../../../lib/prisma.js";
import { AuditAction, AuditEntityType, FinancialTransactionType } from "../../../generated/prisma/enums.js";
import { buildPaginationMeta, getPagination } from "../../../common/utils/pagination.js";

export const create = async (data: CreateTransactionDto, requestUser: AuthUser) => {
  return prisma.$transaction(async (tx) => {
    if (data.sourceAccountId && !(await accountRepository.findById(parseId(data.sourceAccountId), tx))) throw new Error("Source account not found");
    if (data.destinationAccountId && !(await accountRepository.findById(parseId(data.destinationAccountId), tx))) throw new Error("Destination account not found");
    if (data.expenseCategoryId && !(await expenseRepository.findById(parseId(data.expenseCategoryId), tx))) throw new Error("Expense category not found");
    if (data.projectId && !(await projectRepository.findById(parseId(data.projectId), tx))) throw new Error("Project not found");

    const transaction = await transactionRepository.create({
      transactionType: data.transactionType as CreateTransactionDto["transactionType"],
      amount: data.amount,
      currency: data.currency,
      ...(data.notes !== undefined && { notes: data.notes }),
      ...(data.sourceAccountId && { sourceAccountId: parseId(data.sourceAccountId) }),
      ...(data.destinationAccountId && { destinationAccountId: parseId(data.destinationAccountId) }),
      ...(data.projectId && { projectId: parseId(data.projectId) }),
      ...(data.expenseCategoryId && { expenseCategoryId: parseId(data.expenseCategoryId) }),
      ...(data.donationId && { donationId: parseId(data.donationId) }),
      createdById: parseId(requestUser.sub),
    }, tx);
    const action = data.transactionType === FinancialTransactionType.TRANSFER
      ? AuditAction.TRANSFER
      : data.transactionType === FinancialTransactionType.ALLOCATION
        || data.transactionType === FinancialTransactionType.EXPENSE
        ? AuditAction.PROCESS
        : AuditAction.CREATE;
    await recordAudit({
      userId: parseId(requestUser.sub),
      action,
      entityType: AuditEntityType.FINANCIAL_TRANSACTION,
      entityId: transaction.id,
      newValues: transaction,
    }, tx);
    return transaction;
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
  if (!transaction) throw new Error("Transaction not found");
  return transaction;
};