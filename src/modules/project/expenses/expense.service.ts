import { parseId } from "../../../common/utils/parseId.js";
import { recordAudit } from "../../../common/utils/audit.js";
import * as expenseRepository from "./expense.repository.js";
import * as projectFundRepository from "../project-funds/fund.repository.js";
import * as financialTransactionRepository from "../../financial/transactions/transaction.repository.js";
import * as financialAccountRepository from "../../financial/accounts/account.repository.js";
import * as projectRepository from "../projects/project.repository.js";
import type { CreateProjectExpenseDto, ListProjectExpensesQuery } from "./expense.types.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { AuditAction, AuditEntityType, FinancialTransactionType, UserRole } from "../../../generated/prisma/enums.js";
import { prisma } from "../../../lib/prisma.js";
import { getPagination, buildPaginationMeta } from "../../../common/utils/pagination.js";

export const create = async (data: CreateProjectExpenseDto, requestUser: AuthUser) => {
  const projectFundId = parseId(data.projectFundId);
  const userId = parseId(requestUser.sub);

  return prisma.$transaction(async (tx) => {
    const projectFund = await projectFundRepository.findForPosting(projectFundId, tx);
    if (!projectFund) throw new Error("Project fund not found");
    const financialAccountId = projectFund.financialAccountId;
    await financialAccountRepository.lockForPosting(financialAccountId, tx);
    await projectRepository.lockForFinancialPosting(projectFund.projectId, tx);
    await projectFundRepository.lockForPosting(projectFundId, tx);
    const postingFund = await projectFundRepository.findForPosting(projectFundId, tx);
    if (!postingFund) throw new Error("Project fund not found");
    if (
      requestUser.role === UserRole.PROJECT_MANAGER
      && postingFund.project.projectManagerId !== userId
    ) {
      throw new Error("Project fund not found");
    }
    const financialAccount = await financialAccountRepository.findById(financialAccountId, tx);
    if (!financialAccount || !financialAccount.isActive) throw new Error("Financial account is not active");
    const [oldFund, oldFundBalance, oldBankBalance, oldTotalReceived, oldTotalSpent, oldBankReceived, oldBankSpent] = await Promise.all([
      projectFundRepository.findById(projectFundId, tx),
      projectFundRepository.calculateBalance(projectFundId, tx),
      financialAccountRepository.calculateBalance(financialAccountId, tx),
      projectFundRepository.calculateTotalReceived(projectFundId, tx),
      projectFundRepository.calculateTotalSpent(projectFundId, tx),
      financialAccountRepository.calculateTotalReceived(financialAccountId, tx),
      financialAccountRepository.calculateTotalSpent(financialAccountId, tx),
    ]);
    if (!oldFund) throw new Error("Project fund not found");
    if (oldFundBalance.lessThan(data.amount)) {
      throw new Error(`Project fund has insufficient allocated funds (${financialAccount.currency})`);
    }
    if (oldBankBalance.lessThan(data.amount)) {
      throw new Error(`Financial account has insufficient funds (${financialAccount.currency})`);
    }

    const expense = await expenseRepository.create({
      projectFundId,
      category: data.category,
      amount: data.amount,
      ...(data.description && { description: data.description }),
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
    if (!newFund) throw new Error("Project fund not found after expense posting");
    const updatedExpense = await expenseRepository.findById(expense.id, tx);
    if (!updatedExpense) throw new Error("Project expense not found after posting");
    const transaction = await financialTransactionRepository.findById(financialTransaction.id, tx);
    if (!transaction) throw new Error("Financial transaction not found after project expense posting");

    await recordAudit({
      userId,
      principalType: requestUser.principalType,
      action: AuditAction.PROCESS,
      entityType: AuditEntityType.FINANCIAL_TRANSACTION,
      entityId: financialTransaction.id,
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
  });
};

export const list = async (query: ListProjectExpensesQuery, requestUser: AuthUser) => {
  const filters = {
    ...(query.projectFundId && { projectFundId: parseId(query.projectFundId) }),
    ...(query.category && { category: query.category }),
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
  if (!expense) throw new Error("Project Expense not found");
  if (
    requestUser.role === UserRole.PROJECT_MANAGER
    && expense.projectFund.project.projectManagerId !== parseId(requestUser.sub)
  ) {
    throw new Error("Project Expense not found");
  }
  return expense;
};