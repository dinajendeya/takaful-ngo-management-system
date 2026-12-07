import { parseId } from "../../../common/utils/parseId.js";
import * as transactionRepository from "./transaction.repository.js";
import * as accountRepository from "../accounts/account.repository.js";
import * as projectFundRepository from "../../project/project-funds/fund.repository.js";
import * as projectRepository from "../../project/projects/project.repository.js";
import type { CreateTransactionDto, ListTransactionsQuery } from "./transaction.type.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { prisma } from "../../../lib/prisma.js";
import { AuditAction, AuditEntityType, FinancialTransactionType, UserRole } from "../../../generated/prisma/enums.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { buildPaginationMeta, getPagination } from "../../../common/utils/pagination.js";

export class TransactionWorkflowError extends Error {
  constructor(message: string, readonly statusCode: number) {
    super(message);
    this.name = "TransactionWorkflowError";
  }
}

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

const financialAccountSnapshot = async (
  accountId: bigint,
  tx: Prisma.TransactionClient,
) => {
  const account = await accountRepository.findById(accountId, tx);
  if (!account) throw new Error("Financial account not found while creating audit snapshot");
  const [balance, totalReceived, totalSpent] = await Promise.all([
    accountRepository.calculateBalance(accountId, tx),
    accountRepository.calculateTotalReceived(accountId, tx),
    accountRepository.calculateTotalSpent(accountId, tx),
  ]);
  return { ...account, balance, totalReceived, totalSpent };
};

const projectFundSnapshot = async (id: bigint, tx: Prisma.TransactionClient) => {
  const fund = await projectFundRepository.findById(id, tx);
  if (!fund) throw new Error("Project fund not found");
  const [allocatedBalance, totalReceived, totalSpent] = await Promise.all([
    projectFundRepository.calculateBalance(id, tx),
    projectFundRepository.calculateTotalReceived(id, tx),
    projectFundRepository.calculateTotalSpent(id, tx),
  ]);
  return { ...fund, allocatedBalance, totalReceived, totalSpent };
};

export const create = async (data: CreateTransactionDto, requestUser: AuthUser) => {
  if (
    data.transactionType !== FinancialTransactionType.ALLOCATION &&
    data.transactionType !== FinancialTransactionType.TRANSFER
  ) {
    throw new TransactionWorkflowError(
      `${data.transactionType} transactions must be created by their dedicated module`,
      400,
    );
  }

  return prisma.$transaction(async (tx) => {
    const userId = parseId(requestUser.sub);
    const oldValues: Record<string, unknown> = {
      sourceAccount: null,
      destinationAccount: null,
      projectFund: null,
      financialTransaction: null,
    };
    let sourceAccountId: bigint | undefined;
    let destinationAccountId: bigint | undefined;
    let projectFundId: bigint | undefined;
    let projectId: bigint | undefined;
    let currency: string;

    if (data.transactionType === FinancialTransactionType.TRANSFER) {
      sourceAccountId = requiredId(data.sourceAccountId, "Source account");
      destinationAccountId = requiredId(data.destinationAccountId, "Destination account");
      if (sourceAccountId === destinationAccountId) {
        throw new Error("Source and destination accounts must be different");
      }

      for (const id of [sourceAccountId, destinationAccountId].sort((a, b) => a < b ? -1 : 1)) {
        await accountRepository.lockForPosting(id, tx);
      }
      const sourceAccount = await getActiveAccount(tx, sourceAccountId, "Source");
      const destinationAccount = await getActiveAccount(tx, destinationAccountId, "Destination");
      if (sourceAccount.currency !== destinationAccount.currency) {
        throw new Error("Source and destination accounts must use the same currency");
      }
      assertCurrencyMatches(data.currency, sourceAccount.currency);
      currency = sourceAccount.currency;
      const sourceBalance = await accountRepository.calculateBalance(sourceAccountId, tx);
      if (sourceBalance.lessThan(data.amount)) {
        throw new TransactionWorkflowError("Insufficient funds", 400);
      }
      oldValues.sourceAccount = await financialAccountSnapshot(sourceAccountId, tx);
      oldValues.destinationAccount = await financialAccountSnapshot(destinationAccountId, tx);
    } else {
      sourceAccountId = requiredId(data.sourceAccountId, "Source account");
      projectId = requiredId(data.projectId, "Project");
      if (data.destinationAccountId !== undefined) {
        destinationAccountId = parseId(data.destinationAccountId);
        if (sourceAccountId === destinationAccountId) {
          throw new Error("Source and destination accounts must be different");
        }
      }
      const accountIdsToLock = [sourceAccountId, destinationAccountId]
        .filter((id): id is bigint => id !== undefined)
        .sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
      for (const id of accountIdsToLock) {
        await accountRepository.lockForPosting(id, tx);
      }
      const sourceAccount = await getActiveAccount(tx, sourceAccountId, "Source");
      const destinationAccount = destinationAccountId === undefined
        ? undefined
        : await getActiveAccount(tx, destinationAccountId, "Destination");
      if (destinationAccount && destinationAccount.currency !== sourceAccount.currency) {
        throw new Error("Source and destination accounts must use the same currency");
      }
      const project = await projectRepository.findById(projectId, tx);
      if (!project) throw new Error("Project not found");
      assertCurrencyMatches(data.currency, sourceAccount.currency);
      currency = sourceAccount.currency;
      const availableForAllocation = await accountRepository.calculateAvailableForAllocation(sourceAccountId, tx);
      if (availableForAllocation.lessThan(data.amount)) {
        throw new TransactionWorkflowError("Insufficient funds", 400);
      }
      const fundAccountId = destinationAccountId ?? sourceAccountId;
      const existingFund = await projectFundRepository.findByProjectFinancialAccount(projectId, fundAccountId, tx);
      const fund = await projectFundRepository.upsertForDonation(projectId, fundAccountId, tx);
      projectFundId = fund.id;
      await projectFundRepository.lockForPosting(projectFundId, tx);
      oldValues.sourceAccount = await financialAccountSnapshot(sourceAccountId, tx);
      if (destinationAccountId !== undefined) {
        oldValues.destinationAccount = await financialAccountSnapshot(destinationAccountId, tx);
      }
      oldValues.projectFund = existingFund ? await projectFundSnapshot(projectFundId, tx) : null;
    }

    const transaction = await transactionRepository.create({
      transactionType: data.transactionType,
      amount: data.amount,
      currency,
      ...(data.notes !== undefined && { notes: data.notes }),
      ...(sourceAccountId !== undefined && { sourceAccountId }),
      ...(destinationAccountId !== undefined && { destinationAccountId }),
      ...(projectFundId !== undefined && { projectFundId }),
      createdById: userId,
    }, tx);
    if (projectFundId !== undefined) await projectFundRepository.touch(projectFundId, tx);

    const [updatedSourceAccount, updatedDestinationAccount, updatedProjectFund] = await Promise.all([
      sourceAccountId ? financialAccountSnapshot(sourceAccountId, tx) : null,
      destinationAccountId ? financialAccountSnapshot(destinationAccountId, tx) : null,
      projectFundId ? projectFundSnapshot(projectFundId, tx) : null,
    ]);

    const action = data.transactionType === FinancialTransactionType.TRANSFER
      ? AuditAction.TRANSFER
      : AuditAction.PROCESS;
    await recordAudit({
      userId,
      principalType: requestUser.principalType,
      action,
      entityType: AuditEntityType.FINANCIAL_TRANSACTION,
      entityId: transaction.id,
      oldValues,
      newValues: {
        sourceAccount: updatedSourceAccount,
        destinationAccount: updatedDestinationAccount,
        projectFund: updatedProjectFund,
        financialTransaction: transaction,
      },
    }, tx);
    return transaction;
  });
};

export const list = async (query: ListTransactionsQuery, requestUser: AuthUser) => {
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const filters = {
    ...(query.transactionType !== undefined && { transactionType: query.transactionType }),
    ...(query.projectFundId !== undefined && { projectFundId: parseId(query.projectFundId) }),
    ...(query.search !== undefined && { search: query.search }),
    ...(requestUser.role === UserRole.PROJECT_MANAGER && { projectManagerId: parseId(requestUser.sub) }),
  };
  const [data, total] = await Promise.all([
    transactionRepository.findMany(filters, skip, take),
    transactionRepository.count(filters),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

export const getById = async (id: string, requestUser: AuthUser) => {
  const projectManagerId = requestUser.role === UserRole.PROJECT_MANAGER
    ? parseId(requestUser.sub)
    : undefined;
  const transaction = await transactionRepository.findById(parseId(id), prisma, projectManagerId);
  if (!transaction) throw new Error("Transaction not found");
  return transaction;
};
