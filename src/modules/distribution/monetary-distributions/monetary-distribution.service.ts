import { parseId } from "../../../common/utils/parseId.js";
import { AppError } from "../../../common/utils/AppError.js";
import { getPagination, buildPaginationMeta } from "../../../common/utils/pagination.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import {
  AuditAction,
  AuditEntityType,
  FinancialTransactionType,
  ProjectExpenseCategory,
  ProjectMonetaryAidStatus,
  ProjectStatus,
  UserRole,
} from "../../../generated/prisma/enums.js";
import * as distributionRepository from "../distributions/distribution.repository.js";
import * as monetaryDistributionRepository from "./monetary-distribution.repository.js";
import * as familyService from "../../family/families/family.service.js";
import * as projectRepository from "../../project/projects/project.repository.js";
import * as projectFundRepository from "../../project/project-funds/fund.repository.js";
import * as monetaryAidRepository from "../../project/monetary-aids/monetary-aid.repository.js";
import * as projectExpenseRepository from "../../project/expenses/expense.repository.js";
import * as financialAccountRepository from "../../financial/accounts/account.repository.js";
import * as financialTransactionRepository from "../../financial/transactions/transaction.repository.js";
import type { CreateMonetaryDistributionDto } from "./monetary-distribution.types.js";
import type { DistributionFilters, ListDistributionsQuery } from "../distributions/distribution.types.js";

const getScope = (actor: AuthUser): DistributionFilters => {
  if (actor.role === UserRole.BRANCH_MANAGER || actor.role === UserRole.DISTRIBUTOR) {
    if (!actor.branchId) throw new AppError("Forbidden", 403);
    return {
      branchId: parseId(actor.branchId),
      ...(actor.role === UserRole.DISTRIBUTOR && { distributedById: parseId(actor.sub) }),
    };
  }
  return {};
};

const findMany = async (
  query: ListDistributionsQuery,
  filters: DistributionFilters,
) => {
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const where = { ...filters, monetaryOnly: true };
  const [data, total] = await Promise.all([
    distributionRepository.findMany(where, skip, take),
    distributionRepository.count(where),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

const projectScope = async (
  projectIdValue: string,
  actor: AuthUser,
): Promise<DistributionFilters> => {
  const projectId = parseId(projectIdValue);
  const project = await distributionRepository.findProject(projectId);
  if (!project) throw new AppError("Project not found", 404);
  if (
    actor.role === UserRole.PROJECT_MANAGER
    && project.projectManagerId !== parseId(actor.sub)
  ) {
    throw new AppError("Forbidden", 403);
  }
  return { ...getScope(actor), projectId };
};

export const findAll = async (query: ListDistributionsQuery, actor: AuthUser) => {
  return findMany(query, getScope(actor));
};

export const findByProject = async (
  projectId: string,
  query: ListDistributionsQuery,
  actor: AuthUser,
) => {
  return findMany(query, await projectScope(projectId, actor));
};

export const findByDistributor = async (
  distributorIdValue: string,
  query: ListDistributionsQuery,
  actor: AuthUser,
) => {
  const distributorId = parseId(distributorIdValue);
  if (actor.role === UserRole.DISTRIBUTOR && distributorId !== parseId(actor.sub)) {
    throw new AppError("Forbidden", 403);
  }
  return findMany(query, { ...getScope(actor), distributedById: distributorId });
};

export const findOne = async (idValue: string, actor: AuthUser) => {
  const distribution = await distributionRepository.findById(
    parseId(idValue),
    { ...getScope(actor), monetaryOnly: true },
  );
  if (!distribution) throw new AppError("Distribution record not found", 404);
  return distribution;
};

const financialAccountSnapshot = async (id: bigint, tx: Parameters<typeof financialAccountRepository.findById>[1]) => {
  const account = await financialAccountRepository.findById(id, tx);
  if (!account) throw new AppError("Financial account not found", 404);
  const [balance, totalReceived, totalSpent] = await Promise.all([
    financialAccountRepository.calculateBalance(id, tx),
    financialAccountRepository.calculateTotalReceived(id, tx),
    financialAccountRepository.calculateTotalSpent(id, tx),
  ]);
  return { ...account, balance, totalReceived, totalSpent };
};

const projectFundSnapshot = async (id: bigint, tx: Parameters<typeof projectFundRepository.findById>[1]) => {
  const fund = await projectFundRepository.findById(id, tx);
  if (!fund) throw new AppError("Project fund not found", 404);
  const [allocatedBalance, totalReceived, totalSpent] = await Promise.all([
    projectFundRepository.calculateBalance(id, tx),
    projectFundRepository.calculateTotalReceived(id, tx),
    projectFundRepository.calculateTotalSpent(id, tx),
  ]);
  return { ...fund, allocatedBalance, totalReceived, totalSpent };
};

export const create = async (data: CreateMonetaryDistributionDto, requestUser: AuthUser) => {
  const projectId = parseId(data.projectId);
  const familyId = parseId(data.familyId);
  const userId = parseId(requestUser.sub);
  const aidIds = data.monetaries.map((aid) => parseId(aid.projectMonetaryAidId));
  return distributionRepository.withTransaction(async (tx) => {
    const family = await familyService.getFamilyForDistribution(familyId.toString());
    if (!family) throw new AppError("Family not found", 404);
    const scope = getScope(requestUser);
    if (scope.branchId !== undefined && family.branchId !== scope.branchId) {
      throw new AppError("Forbidden", 403);
    }

    const project = await monetaryDistributionRepository.findProjectForDistribution(projectId, tx);
    if (!project) throw new AppError("Project not found", 404);
    if (project.status !== ProjectStatus.ACTIVE) {
      throw new AppError("Only active projects can distribute monetary aid", 400);
    }

    const initialAids = await monetaryDistributionRepository.findAidsForDistribution(aidIds, tx);
    if (initialAids.length !== aidIds.length) throw new AppError("A selected monetary aid was not found", 404);
    if (initialAids.some((aid) => aid.status === ProjectMonetaryAidStatus.CANCELLED)) {
      throw new AppError("Cancelled monetary aid cannot be distributed", 400);
    }
    if (initialAids.some((aid) => aid.projectId !== projectId)) {
      throw new AppError("A selected monetary aid does not belong to the selected project", 400);
    }

    const accountIds = [...new Set(initialAids.map((aid) => aid.projectFund.financialAccountId))]
      .sort((left, right) => left < right ? -1 : left > right ? 1 : 0);
    const fundIds = [...new Set(initialAids.map((aid) => aid.projectFundId))]
      .sort((left, right) => left < right ? -1 : left > right ? 1 : 0);
    for (const accountId of accountIds) await financialAccountRepository.lockForPosting(accountId, tx);
    await projectRepository.lockForFinancialPosting(projectId, tx);
    for (const fundId of fundIds) await projectFundRepository.lockForPosting(fundId, tx);
    for (const aidId of [...aidIds].sort((left, right) => left < right ? -1 : left > right ? 1 : 0)) {
      await monetaryAidRepository.lockForDistribution(aidId, tx);
    }

    const aids = await monetaryDistributionRepository.findAidsForDistribution(aidIds, tx);
    if (aids.some((aid) => aid.status === ProjectMonetaryAidStatus.CANCELLED)) {
      throw new AppError("Cancelled monetary aid cannot be distributed", 400);
    }
    if (await monetaryDistributionRepository.findExistingReceipt(familyId, aidIds, tx)) {
      throw new AppError("Family has already received this monetary aid", 400);
    }

    const totalByFund = new Map<string, (typeof aids)[number]["amount"]>();
    const totalByAccount = new Map<string, (typeof aids)[number]["amount"]>();
    for (const aid of aids) {
      const account = aid.projectFund.financialAccount;
      if (!account.isActive) throw new AppError("Financial account is not active", 400);
      if (account.currency !== aid.currency) {
        throw new AppError("Monetary aid currency must match its project fund account currency", 400);
      }
      const fundKey = aid.projectFundId.toString();
      const accountKey = account.id.toString();
      totalByFund.set(fundKey, (totalByFund.get(fundKey) ?? aid.amount.minus(aid.amount)).plus(aid.amount));
      totalByAccount.set(accountKey, (totalByAccount.get(accountKey) ?? aid.amount.minus(aid.amount)).plus(aid.amount));
    }

    const [oldFundSnapshots, oldAccountSnapshots] = await Promise.all([
      Promise.all(fundIds.map(async (fundId) => [fundId.toString(), await projectFundSnapshot(fundId, tx)] as const)),
      Promise.all(accountIds.map(async (accountId) => [accountId.toString(), await financialAccountSnapshot(accountId, tx)] as const)),
    ]);
    const oldFundsById = new Map(oldFundSnapshots);
    const oldAccountsById = new Map(oldAccountSnapshots);
    for (const [fundKey, amount] of totalByFund) {
      const snapshot = oldFundsById.get(fundKey);
      if (!snapshot || snapshot.allocatedBalance.lessThan(amount)) {
        throw new AppError("Insufficient funds in Project Fund", 400);
      }
    }
    for (const [accountKey, amount] of totalByAccount) {
      const snapshot = oldAccountsById.get(accountKey);
      if (!snapshot || snapshot.balance.lessThan(amount)) {
        throw new AppError("Insufficient funds in Project Fund", 400);
      }
    }

    const distribution = await distributionRepository.create({
      familyId,
      branchId: family.branchId,
      projectId,
      projectMonetaryAidIds: aidIds,
      distributedById: userId,
      ...(data.notes !== undefined && { notes: data.notes }),
    }, tx);

    const expenses = [];
    const transactions = [];
    for (const aid of aids) {
      const receipt = distribution.receivedMonetaries.find(
        (receivedAid) => receivedAid.projectMonetaryAidId === aid.id,
      );
      if (!receipt) throw new AppError("Monetary aid receipt was not created", 500);
      const expense = await projectExpenseRepository.create({
        projectFundId: aid.projectFundId,
        category: ProjectExpenseCategory.DIRECT_AID,
        amount: aid.amount,
        ...(aid.description !== null && { description: aid.description }),
        familyReceivedMonetaryId: receipt.id,
        createdById: userId,
      }, tx);
      expenses.push(expense);
      const transaction = await financialTransactionRepository.create({
        transactionType: FinancialTransactionType.PROJECT_EXPENSE,
        amount: aid.amount,
        currency: aid.currency,
        sourceAccountId: aid.projectFund.financialAccountId,
        projectFundId: aid.projectFundId,
        projectExpenseId: expense.id,
        createdById: userId,
      }, tx);
      transactions.push(transaction);
    }
    for (const fundId of fundIds) await projectFundRepository.touch(fundId, tx);

    const [newFundSnapshots, newAccountSnapshots, updatedDistribution] = await Promise.all([
      Promise.all(fundIds.map(async (fundId) => [fundId.toString(), await projectFundSnapshot(fundId, tx)] as const)),
      Promise.all(accountIds.map(async (accountId) => [accountId.toString(), await financialAccountSnapshot(accountId, tx)] as const)),
      distributionRepository.findById(distribution.id, {}, tx),
    ]);
    if (!updatedDistribution) {
      throw new AppError("Distribution record could not be retrieved after posting monetary aid", 500);
    }
    const newFundsById = new Map(newFundSnapshots);
    const newAccountsById = new Map(newAccountSnapshots);

    await distributionRepository.recordDistributionAudit({
      userId,
      principalType: requestUser.principalType,
      action: AuditAction.DISTRIBUTE,
      entityType: AuditEntityType.DISTRIBUTION,
      entityId: distribution.id,
      oldValues: {
        projectFunds: oldFundSnapshots.map(([, snapshot]) => snapshot),
        financialAccounts: oldAccountSnapshots.map(([, snapshot]) => snapshot),
        distribution: null,
        familyReceivedMonetaries: [],
        projectExpenses: [],
        financialTransactions: [],
      },
      newValues: {
        projectFunds: fundIds.map((fundId) => newFundsById.get(fundId.toString())),
        financialAccounts: accountIds.map((accountId) => newAccountsById.get(accountId.toString())),
        distribution: updatedDistribution,
        familyReceivedMonetaries: updatedDistribution.receivedMonetaries,
        projectExpenses: expenses,
        financialTransactions: transactions,
      },
    }, tx);

    return updatedDistribution;
  });
};

