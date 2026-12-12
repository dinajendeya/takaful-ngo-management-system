import { parseId } from "../../../common/utils/parseId.js";
import * as transactionRepository from "./transaction.repository.js";
import * as accountRepository from "../accounts/account.repository.js";
import * as projectFundRepository from "../../project/project-funds/fund.repository.js";
import * as projectRepository from "../../project/projects/project.repository.js";
import type {
  CreateAdjustmentDto,
  CreateAllocationDto,
  CreateTransferDto,
  ListTransactionsQuery,
} from "./transaction.type.js";
import type { CreateTransactionData } from "./transaction.type.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { prisma } from "../../../lib/prisma.js";
import {
  AuditAction,
  AuditEntityType,
  FinancialTransactionType,
  UserRole,
} from "../../../generated/prisma/enums.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { buildPaginationMeta, getPagination } from "../../../common/utils/pagination.js";
import { AppError } from "../../../common/utils/AppError.js";

type AccountSnapshot = Awaited<ReturnType<typeof financialAccountSnapshot>>;
type ProjectFundSnapshot = Awaited<ReturnType<typeof projectFundSnapshot>>;
type AuditSnapshots = {
  sourceAccount: AccountSnapshot | null;
  destinationAccount: AccountSnapshot | null;
  projectFund: ProjectFundSnapshot | null;
  financialTransaction: null;
};

const getActiveAccount = async (
  tx: Prisma.TransactionClient,
  accountId: bigint,
  role: "Source" | "Destination",
) => {
  const account = await accountRepository.findById(accountId, tx);
  if (!account) throw new AppError(`${role} financial account not found`, 404);
  if (!account.isActive) throw new AppError(`${role} financial account is inactive`, 400);
  return account;
};

const financialAccountSnapshot = async (
  accountId: bigint,
  tx: Prisma.TransactionClient,
) => {
  const account = await accountRepository.findById(accountId, tx);
  if (!account) throw new AppError("Financial account not found while creating audit snapshot", 404);
  const [balance, totalReceived, totalSpent] = await Promise.all([
    accountRepository.calculateBalance(accountId, tx),
    accountRepository.calculateTotalReceived(accountId, tx),
    accountRepository.calculateTotalSpent(accountId, tx),
  ]);
  return { ...account, balance, totalReceived, totalSpent };
};

const projectFundSnapshot = async (id: bigint, tx: Prisma.TransactionClient) => {
  const fund = await projectFundRepository.findById(id, tx);
  if (!fund) throw new AppError("Project fund not found", 404);
  const [allocatedBalance, totalReceived, totalSpent] = await Promise.all([
    projectFundRepository.calculateBalance(id, tx),
    projectFundRepository.calculateTotalReceived(id, tx),
    projectFundRepository.calculateTotalSpent(id, tx),
  ]);
  return { ...fund, allocatedBalance, totalReceived, totalSpent };
};

const createAndAudit = async (
  tx: Prisma.TransactionClient,
  data: CreateTransactionData,
  requestUser: AuthUser,
  action: AuditAction,
  oldValues: AuditSnapshots,
) => {
  const transaction = await transactionRepository.create(data, tx);
  if (data.projectFundId !== undefined) await projectFundRepository.touch(data.projectFundId, tx);

  const [updatedSourceAccount, updatedDestinationAccount, updatedProjectFund] = await Promise.all([
    data.sourceAccountId ? financialAccountSnapshot(data.sourceAccountId, tx) : null,
    data.destinationAccountId ? financialAccountSnapshot(data.destinationAccountId, tx) : null,
    data.projectFundId ? projectFundSnapshot(data.projectFundId, tx) : null,
  ]);

  await recordAudit({
    userId: data.createdById,
    principalType: requestUser.principalType,
    action,
    entityType: AuditEntityType.FINANCIAL_TRANSACTION,
    entityId: transaction.id,
    ...(updatedProjectFund && { projectId: updatedProjectFund.projectId }),
    oldValues,
    newValues: {
      sourceAccount: updatedSourceAccount,
      destinationAccount: updatedDestinationAccount,
      projectFund: updatedProjectFund,
      financialTransaction: transaction,
    },
  }, tx);
  return transaction;
};

export const createTransfer = async (data: CreateTransferDto, requestUser: AuthUser) =>
  prisma.$transaction(async (tx) => {
    const userId = parseId(requestUser.sub);
    const sourceAccountId = parseId(data.sourceAccountId);
    const destinationAccountId = parseId(data.destinationAccountId);
    if (sourceAccountId === destinationAccountId) {
      throw new AppError("Source and destination accounts must be different", 400);
    }

    // Lock account rows in a stable order so concurrent transfers cannot deadlock.
    for (const id of [sourceAccountId, destinationAccountId].sort((a, b) => a < b ? -1 : 1)) {
      await accountRepository.lockForPosting(id, tx);
    }
    const sourceAccount = await getActiveAccount(tx, sourceAccountId, "Source");
    const destinationAccount = await getActiveAccount(tx, destinationAccountId, "Destination");
    if (sourceAccount.currency !== destinationAccount.currency) {
      throw new AppError("Source and destination accounts must use the same currency", 400);
    }
    const sourceBalance = await accountRepository.calculateBalance(sourceAccountId, tx);
    if (sourceBalance.lessThan(data.amount)) throw new AppError("Insufficient funds", 400);

    const oldValues: AuditSnapshots = {
      sourceAccount: await financialAccountSnapshot(sourceAccountId, tx),
      destinationAccount: await financialAccountSnapshot(destinationAccountId, tx),
      projectFund: null,
      financialTransaction: null,
    };
    return createAndAudit(tx, {
      transactionType: FinancialTransactionType.TRANSFER,
      amount: data.amount,
      currency: sourceAccount.currency,
      ...(data.notes !== undefined && { notes: data.notes }),
      sourceAccountId,
      destinationAccountId,
      createdById: userId,
    }, requestUser, AuditAction.TRANSFER, oldValues);
  });

export const createAllocation = async (data: CreateAllocationDto, requestUser: AuthUser) =>
  prisma.$transaction(async (tx) => {
    const userId = parseId(requestUser.sub);
    const sourceAccountId = parseId(data.sourceAccountId);
    const destinationAccountId = data.destinationAccountId === undefined
      ? undefined
      : parseId(data.destinationAccountId);
    const projectId = parseId(data.projectId);
    if (destinationAccountId === sourceAccountId) {
      throw new AppError("Source and destination accounts must be different", 400);
    }

    const accountIdsToLock = [sourceAccountId, destinationAccountId]
      .filter((id): id is bigint => id !== undefined)
      .sort((a, b) => a < b ? -1 : a > b ? 1 : 0);
    // Lock every affected account in the same order used by transfers.
    for (const id of accountIdsToLock) await accountRepository.lockForPosting(id, tx);

    const sourceAccount = await getActiveAccount(tx, sourceAccountId, "Source");
    const destinationAccount = destinationAccountId === undefined
      ? undefined
      : await getActiveAccount(tx, destinationAccountId, "Destination");
    if (destinationAccount && destinationAccount.currency !== sourceAccount.currency) {
      throw new AppError("Source and destination accounts must use the same currency", 400);
    }
    const project = await projectRepository.findById(projectId, tx);
    if (!project) throw new AppError("Project not found", 404);

    const availableForAllocation = await accountRepository.calculateAvailableForAllocation(sourceAccountId, tx);
    if (availableForAllocation.lessThan(data.amount)) throw new AppError("Insufficient funds", 400);

    const fundAccountId = destinationAccountId ?? sourceAccountId;
    const existingFund = await projectFundRepository.findByProjectFinancialAccount(
      projectId,
      fundAccountId,
      tx,
    );
    const fund = await projectFundRepository.upsertForDonation(projectId, fundAccountId, tx);
    await projectFundRepository.lockForPosting(fund.id, tx);
    const oldValues: AuditSnapshots = {
      sourceAccount: await financialAccountSnapshot(sourceAccountId, tx),
      destinationAccount: destinationAccountId === undefined
        ? null
        : await financialAccountSnapshot(destinationAccountId, tx),
      projectFund: existingFund ? await projectFundSnapshot(fund.id, tx) : null,
      financialTransaction: null,
    };
    return createAndAudit(tx, {
      transactionType: FinancialTransactionType.ALLOCATION,
      amount: data.amount,
      currency: sourceAccount.currency,
      ...(data.notes !== undefined && { notes: data.notes }),
      sourceAccountId,
      ...(destinationAccountId !== undefined && { destinationAccountId }),
      projectFundId: fund.id,
      createdById: userId,
    }, requestUser, AuditAction.PROCESS, oldValues);
  });

export const createAdjustment = async (data: CreateAdjustmentDto, requestUser: AuthUser) =>
  prisma.$transaction(async (tx) => {
    const userId = parseId(requestUser.sub);
    const destinationAccountId = parseId(data.destinationAccountId);
    await accountRepository.lockForPosting(destinationAccountId, tx);
    const destinationAccount = await getActiveAccount(tx, destinationAccountId, "Destination");
    const oldValues: AuditSnapshots = {
      sourceAccount: null,
      destinationAccount: await financialAccountSnapshot(destinationAccountId, tx),
      projectFund: null,
      financialTransaction: null,
    };

    return createAndAudit(tx, {
      transactionType: FinancialTransactionType.ADJUSTMENT,
      amount: data.amount,
      currency: destinationAccount.currency,
      notes: data.notes,
      destinationAccountId,
      createdById: userId,
    }, requestUser, AuditAction.ADJUSTMENT, oldValues);
  });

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
  const transaction = await transactionRepository.findById(parseId(id));
  if (!transaction) throw new AppError("Transaction not found", 404);
  if (
    requestUser.role === UserRole.PROJECT_MANAGER &&
    transaction.projectFund?.project.projectManagerId !== parseId(requestUser.sub)
  ) {
    throw new AppError("Forbidden", 403);
  }
  return transaction;
};
