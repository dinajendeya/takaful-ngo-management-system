import { parseId } from "../../../common/utils/parseId.js";
import * as transactionRepository from "./transaction.repository.js";
import * as accountRepository from "../accounts/account.repository.js";
import * as expenseRepository from "../expenses/expense.repository.js";
import * as projectTransactionRepository from "../../project/transactions/transaction.repository.js";
import type { CreateTransactionDto, ListTransactionsQuery } from "./transaction.type.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { prisma } from "../../../lib/prisma.js";
import { AuditAction, AuditEntityType, FinancialTransactionType } from "../../../generated/prisma/enums.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { buildPaginationMeta, getPagination } from "../../../common/utils/pagination.js";

const getActiveAccount = async (
  tx: Prisma.TransactionClient,
  accountId: bigint,
  role: "Source" | "Destination",
) => {
  const account = await accountRepository.findById(accountId, tx);
  if (!account) throw new Error(`${role} financial account not found`);
  if (!account.isActive) throw new Error(`${role} financial account is not active`);
  return account;
};

const assertCurrencyMatches = (providedCurrency: string | undefined, accountCurrency: string) => {
  if (providedCurrency !== undefined && providedCurrency !== accountCurrency) {
    throw new Error("Transaction currency must match the affected accounts");
  }
};

const requiredId = (id: string | undefined, field: string) => {
  if (!id) throw new Error(`${field} is required`);
  return parseId(id);
};

const debitAccount = async (
  tx: Prisma.TransactionClient,
  accountId: bigint,
  currency: string,
  amount: number,
) => {
  const result = await accountRepository.adjustBalance(accountId, currency, {
    spent: amount,
    balance: -amount,
    minimumBalance: amount,
  }, tx);
  if (result.count !== 1) {
    throw new Error("Source account is inactive, has changed currency, or has insufficient funds");
  }
  const updatedAccount = await accountRepository.findById(accountId, tx);
  if (!updatedAccount) throw new Error("Source account not found after balance update");
  return updatedAccount;
};

export const create = async (data: CreateTransactionDto, requestUser: AuthUser) => {
  return prisma.$transaction(async (tx) => {
    const userId = parseId(requestUser.sub);
    const oldValues: Record<string, unknown> = {
      sourceAccount: null,
      destinationAccount: null,
      projectTransaction: null,
      financialTransaction: null,
    };
    let sourceAccountId: bigint | undefined;
    let destinationAccountId: bigint | undefined;
    let projectTransactionId: bigint | undefined;
    let expenseCategoryId: bigint | undefined;
    let currency: string;
    let updatedSourceAccount: unknown = null;
    let updatedDestinationAccount: unknown = null;
    let updatedProjectTransaction: unknown = null;

    if (data.transactionType === FinancialTransactionType.TRANSFER) {
      sourceAccountId = requiredId(data.sourceAccountId, "Source account");
      destinationAccountId = requiredId(data.destinationAccountId, "Destination account");

      const sourceAccount = await getActiveAccount(tx, sourceAccountId, "Source");
      const destinationAccount = await getActiveAccount(tx, destinationAccountId, "Destination");
      if (sourceAccount.currency !== destinationAccount.currency) {
        throw new Error("Source and destination accounts must use the same currency");
      }
      assertCurrencyMatches(data.currency, sourceAccount.currency);
      currency = sourceAccount.currency;
      oldValues.sourceAccount = sourceAccount;
      oldValues.destinationAccount = destinationAccount;
      const updatedAccounts = await accountRepository.applyTransfer(
        sourceAccountId,
        destinationAccountId,
        currency,
        data.amount,
        tx,
      );
      updatedSourceAccount = updatedAccounts.sourceAccount;
      updatedDestinationAccount = updatedAccounts.destinationAccount;

    } else if (data.transactionType === FinancialTransactionType.EXPENSE) {
      sourceAccountId = requiredId(data.sourceAccountId, "Source account");
      expenseCategoryId = requiredId(data.expenseCategoryId, "Expense category");
      const sourceAccount = await getActiveAccount(tx, sourceAccountId, "Source");
      const category = await expenseRepository.findById(expenseCategoryId, tx);
      if (!category) throw new Error("Expense category not found");

      assertCurrencyMatches(data.currency, sourceAccount.currency);
      currency = sourceAccount.currency;

      oldValues.sourceAccount = sourceAccount;
      updatedSourceAccount = await debitAccount(tx, sourceAccount.id, currency, data.amount);

    } else {
      sourceAccountId = requiredId(data.sourceAccountId, "Source account");
      projectTransactionId = requiredId(data.projectTransactionId, "Project transaction");
      const sourceAccount = await getActiveAccount(tx, sourceAccountId, "Source");
      const projectTransaction = await projectTransactionRepository.findForPosting(projectTransactionId, tx);
      if (!projectTransaction) throw new Error("Project transaction not found");

      if (sourceAccount.currency !== projectTransaction.currency) {
        throw new Error("Source account and project transaction must use the same currency");
      }
      assertCurrencyMatches(data.currency, projectTransaction.currency);
      currency = projectTransaction.currency;
      
      oldValues.sourceAccount = sourceAccount;
      oldValues.projectTransaction = projectTransaction;
      updatedSourceAccount = await debitAccount(tx, sourceAccount.id, currency, data.amount);
      updatedProjectTransaction = await projectTransactionRepository.updateBalance(
        projectTransactionId,
        { Received: data.amount, balance: data.amount },
        tx,
      );
    }

    const transaction = await transactionRepository.create({
      transactionType: data.transactionType,
      amount: data.amount,
      currency,
      ...(data.notes !== undefined && { notes: data.notes }),
      ...(sourceAccountId !== undefined && { sourceAccountId }),
      ...(destinationAccountId !== undefined && { destinationAccountId }),
      ...(projectTransactionId !== undefined && { projectTransactionId }),
      ...(expenseCategoryId !== undefined && { expenseCategoryId }),
      createdById: userId,
    }, tx);

    const action = data.transactionType === FinancialTransactionType.TRANSFER
      ? AuditAction.TRANSFER
      : AuditAction.PROCESS;
    await recordAudit({
      userId,
      action,
      entityType: AuditEntityType.FINANCIAL_TRANSACTION,
      entityId: transaction.id,
      oldValues,
      newValues: {
        sourceAccount: updatedSourceAccount,
        destinationAccount: updatedDestinationAccount,
        projectTransaction: updatedProjectTransaction,
        financialTransaction: transaction,
      },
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
