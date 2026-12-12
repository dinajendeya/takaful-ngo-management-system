import { parseId } from "../../../common/utils/parseId.js";
import { recordAudit } from "../../../common/utils/audit.js";
import * as expenseRepository from "./expense.repository.js";
import * as projectFundRepository from "../project-funds/fund.repository.js";
import * as financialTransactionRepository from "../../financial/transactions/transaction.repository.js";
import * as financialAccountRepository from "../../financial/accounts/account.repository.js";
import * as projectRepository from "../projects/project.repository.js";
import type { CreateProjectExpenseDto, ListProjectExpensesQuery } from "./expense.types.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import {
  AuditAction,
  AuditEntityType,
  FinancialTransactionType,
  ProjectExpenseCategory,
  ProjectStatus,
  UserRole,
} from "../../../generated/prisma/enums.js";
import { prisma } from "../../../lib/prisma.js";
import { getPagination, buildPaginationMeta } from "../../../common/utils/pagination.js";
import { AppError } from "../../../common/utils/AppError.js";
import type { Prisma } from "../../../generated/prisma/client.js";

export const create = async (
  data: CreateProjectExpenseDto & { volunteerId?: bigint },
  requestUser: AuthUser,
  transaction?: Prisma.TransactionClient,
) => {
  if (
    data.category === ProjectExpenseCategory.VOLUNTEERS
    && data.volunteerId === undefined
  ) {
    throw new AppError("Volunteer expenses must be paid through the stipend workflow", 400);
  }

  const projectFundId = parseId(data.projectFundId);
  const userId = parseId(requestUser.sub);

  const createWithClient = async (tx: Prisma.TransactionClient) => {
    const projectFund = await projectFundRepository.findForPosting(projectFundId, tx);
    if (!projectFund) throw new AppError("Project fund not found", 404);
    const financialAccountId = projectFund.financialAccountId;
    await financialAccountRepository.lockForPosting(financialAccountId, tx);
    await projectRepository.lockForFinancialPosting(projectFund.projectId, tx);
    await projectFundRepository.lockForPosting(projectFundId, tx);
    const postingFund = await projectFundRepository.findForPosting(projectFundId, tx);
    if (!postingFund) throw new AppError("Project fund not found", 404);
    if (postingFund.project.status !== ProjectStatus.ACTIVE) {
      throw new AppError("Only active projects can have expenses recorded", 400);
    }
    if (
      requestUser.role === UserRole.PROJECT_MANAGER
      && postingFund.project.projectManagerId !== userId
    ) {
      throw new AppError("Forbidden", 403);
    }
    const financialAccount = await financialAccountRepository.findById(financialAccountId, tx);
    if (!financialAccount) throw new AppError("Financial account not found", 404);
    if (!financialAccount.isActive) throw new AppError("Financial account is inactive", 400);
    const [oldFund, oldFundBalance, oldBankBalance, oldTotalReceived, oldTotalSpent, oldBankReceived, oldBankSpent] = await Promise.all([
      projectFundRepository.findById(projectFundId, tx),
      projectFundRepository.calculateBalance(projectFundId, tx),
      financialAccountRepository.calculateBalance(financialAccountId, tx),
      projectFundRepository.calculateTotalReceived(projectFundId, tx),
      projectFundRepository.calculateTotalSpent(projectFundId, tx),
      financialAccountRepository.calculateTotalReceived(financialAccountId, tx),
      financialAccountRepository.calculateTotalSpent(financialAccountId, tx),
    ]);
    if (!oldFund) throw new AppError("Project fund not found", 404);
    if (oldFundBalance.lessThan(data.amount)) {
      throw new AppError(`Project fund has insufficient allocated funds (${financialAccount.currency})`, 400);
    }
    if (oldBankBalance.lessThan(data.amount)) {
      throw new AppError(`Financial account has insufficient funds (${financialAccount.currency})`, 400);
    }

    const expense = await expenseRepository.create({
      projectFundId,
      category: data.category,
      amount: data.amount,
      ...(data.description && { description: data.description }),
      ...(data.volunteerId !== undefined && { volunteerId: data.volunteerId }),
      createdById: userId,
    }, tx);
    const financialTransaction = await financialTransactionRepository.create({
      transactionType: FinancialTransactionType.PROJECT_EXPENSE,
      amount: data.amount,
      currency: financialAccount.currency,
      sourceAccountId: financialAccountId,
      projectFundId,
      projectExpenseId: expense.id,
      createdById: userId,
    }, tx);
    await projectFundRepository.touch(projectFundId, tx);
    const [newFund, newFundBalance, newBankBalance, newTotalReceived, newTotalSpent, newBankReceived, newBankSpent] = await Promise.all([
      projectFundRepository.findById(projectFundId, tx),
      projectFundRepository.calculateBalance(projectFundId, tx),
      financialAccountRepository.calculateBalance(financialAccountId, tx),
      projectFundRepository.calculateTotalReceived(projectFundId, tx),
      projectFundRepository.calculateTotalSpent(projectFundId, tx),
      financialAccountRepository.calculateTotalReceived(financialAccountId, tx),
      financialAccountRepository.calculateTotalSpent(financialAccountId, tx),
    ]);
    if (!newFund) throw new AppError("Project fund not found after expense posting", 500);
    const updatedExpense = await expenseRepository.findById(expense.id, tx);
    if (!updatedExpense) throw new AppError("Project expense not found after posting", 500);
    const transaction = await financialTransactionRepository.findById(financialTransaction.id, tx);
    if (!transaction) throw new AppError("Financial transaction not found after project expense posting", 500);

    await recordAudit({
      userId,
      principalType: requestUser.principalType,
      action: AuditAction.PROCESS,
      entityType: AuditEntityType.PROJECT_EXPENSE,
      entityId: expense.id,
      projectId: projectFund.projectId,
      oldValues: {
        projectFund: { ...oldFund, allocatedBalance: oldFundBalance, totalReceived: oldTotalReceived, totalSpent: oldTotalSpent },
        financialAccount: { ...financialAccount, balance: oldBankBalance, totalReceived: oldBankReceived, totalSpent: oldBankSpent },
        projectExpense: null,
        financialTransaction: null,
      },
      newValues: {
        projectFund: { ...newFund, allocatedBalance: newFundBalance, totalReceived: newTotalReceived, totalSpent: newTotalSpent },
        financialAccount: { ...financialAccount, balance: newBankBalance, totalReceived: newBankReceived, totalSpent: newBankSpent },
        projectExpense: updatedExpense,
        financialTransaction: transaction,
      },
    }, tx);

    return updatedExpense;
  };

  return transaction
    ? createWithClient(transaction)
    : prisma.$transaction(createWithClient);
};

export const list = async (query: ListProjectExpensesQuery, requestUser: AuthUser) => {
  const filters = {
    ...(query.projectFundId && { projectFundId: parseId(query.projectFundId) }),
    ...(query.category && { category: query.category }),
    ...(query.volunteerId && { volunteerId: parseId(query.volunteerId) }),
    ...(requestUser.role === UserRole.PROJECT_MANAGER && { projectManagerId: parseId(requestUser.sub) }),
  };
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const [data, total] = await Promise.all([
    expenseRepository.findMany(filters, skip, take),
    expenseRepository.count(filters),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

export const getById = async (id: string, requestUser: AuthUser) => {
  const expense = await expenseRepository.findById(parseId(id));
  if (!expense) throw new AppError("Project Expense not found", 404);
  if (
    requestUser.role === UserRole.PROJECT_MANAGER
    && expense.projectFund.project.projectManagerId !== parseId(requestUser.sub)
  ) {
    throw new AppError("Forbidden", 403);
  }
  return expense;
};