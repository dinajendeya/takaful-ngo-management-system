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
  const familyId = parseId(data.familyId);
  const aidId = parseId(data.projectMonetaryAidId);
  const financialAccountId = parseId(data.financialAccountId);
  const userId = parseId(requestUser.sub);

  return distributionRepository.withTransaction(async (tx) => {
    const family = await monetaryDistributionRepository.findFamilyForDistribution(familyId, tx);
    if (!family) throw new AppError("Family not found", 404);
    if (
      (requestUser.role === UserRole.BRANCH_MANAGER || requestUser.role === UserRole.DISTRIBUTOR)
      && (!requestUser.branchId || family.branchId !== parseId(requestUser.branchId))
    ) {
      throw new AppError("You can only distribute to families in your branch", 403);
    }

    let aid = await monetaryDistributionRepository.findAidForDistribution(aidId, tx);
    if (!aid) throw new AppError("Project monetary aid not found", 404);
    let project = await monetaryDistributionRepository.findProjectForDistribution(aid.projectId, tx);
    if (!project) throw new AppError("Project not found", 404);
    if (project.status !== ProjectStatus.ACTIVE) {
      throw new AppError("Only active projects can distribute monetary aid", 400);
    }
    if (aid.status === ProjectMonetaryAidStatus.CANCELLED) {
      throw new AppError("Cancelled monetary aid cannot be distributed", 400);
    }

    const account = await financialAccountRepository.findById(financialAccountId, tx);
    if (!account) throw new AppError("Financial account not found", 404);
    if (!account.isActive) throw new AppError("Financial account is not active", 400);

    const fund = await projectFundRepository.findByProjectFinancialAccount(
      project.id,
      account.id,
      tx,
    );
    if (!fund) {
      throw new AppError(
        "No funds have been allocated to this project for this financial account",
        400,
      );
    }
    if (!aid.currency || account.currency !== aid.currency) {
      throw new AppError("Financial account currency must match the monetary aid currency", 400);
    }

    // Lock account and fund rows before reading balances so concurrent postings serialize.
    await financialAccountRepository.lockForPosting(account.id, tx);
    await projectRepository.lockForFinancialPosting(project.id, tx);
    await projectFundRepository.lockForPosting(fund.id, tx);
    await monetaryAidRepository.lockForDistribution(aid.id, tx);

    // Re-read mutable records after locking so status and currency checks use the committed state.
    aid = await monetaryDistributionRepository.findAidForDistribution(aidId, tx);
    if (!aid) throw new AppError("Project monetary aid not found", 404);
    if (aid.status === ProjectMonetaryAidStatus.CANCELLED) {
      throw new AppError("Cancelled monetary aid cannot be distributed", 400);
    }
    project = await monetaryDistributionRepository.findProjectForDistribution(aid.projectId, tx);
    if (!project) throw new AppError("Project not found", 404);
    if (project.status !== ProjectStatus.ACTIVE) {
      throw new AppError("Only active projects can distribute monetary aid", 400);
    }
    const lockedAccount = await financialAccountRepository.findById(account.id, tx);
    if (!lockedAccount) throw new AppError("Financial account not found", 404);
    if (!lockedAccount.isActive) throw new AppError("Financial account is not active", 400);
    if (!aid.currency || lockedAccount.currency !== aid.currency) {
      throw new AppError("Financial account currency must match the monetary aid currency", 400);
    }
    if (await monetaryDistributionRepository.findExistingReceipt(familyId, aidId, tx)) {
      throw new AppError("Family has already received this monetary aid", 400);
    }

    const [oldFundSnapshot, oldAccountSnapshot] = await Promise.all([
      projectFundSnapshot(fund.id, tx),
      financialAccountSnapshot(account.id, tx),
    ]);
    if (oldFundSnapshot.allocatedBalance.lessThan(aid.amount)) {
      throw new AppError("Insufficient funds in Project Fund", 400);
    }
    if (oldAccountSnapshot.balance.lessThan(aid.amount)) {
      throw new AppError("Insufficient funds in Financial Account", 400);
    }

    const distribution = await distributionRepository.create({
      familyId,
      branchId: family.branchId,
      projectId: project.id,
      projectMonetaryAidIds: [aidId],
      distributedById: userId,
      ...(data.notes !== undefined && { notes: data.notes }),
    }, tx);

    const receipt = distribution.receivedMonetaries.find(
      (receivedAid) => receivedAid.projectMonetaryAidId === aid.id,
    );
    if (!receipt) throw new AppError("Monetary aid receipt was not created", 500);
    const expense = await projectExpenseRepository.create({
      projectFundId: fund.id,
      category: ProjectExpenseCategory.DIRECT_AID,
      amount: aid.amount,
      ...(aid.description !== null && { description: aid.description }),
      familyReceivedMonetaryId: receipt.id,
      createdById: userId,
    }, tx);
    const transaction = await financialTransactionRepository.create({
      transactionType: FinancialTransactionType.PROJECT_EXPENSE,
      amount: aid.amount,
      currency: lockedAccount.currency,
      sourceAccountId: lockedAccount.id,
      projectFundId: fund.id,
      projectExpenseId: expense.id,
      createdById: userId,
    }, tx);
    await projectFundRepository.touch(fund.id, tx);

    const [newFundSnapshot, newAccountSnapshot, updatedDistribution] = await Promise.all([
      projectFundSnapshot(fund.id, tx),
      financialAccountSnapshot(lockedAccount.id, tx),
      distributionRepository.findById(distribution.id, {}, tx),
    ]);
    if (!updatedDistribution) {
      throw new AppError("Distribution record could not be retrieved after posting monetary aid", 500);
    }
    const updatedReceipt = updatedDistribution.receivedMonetaries.find(
      (receivedAid) => receivedAid.projectMonetaryAidId === aid.id,
    );
    if (!updatedReceipt) throw new AppError("Monetary aid receipt was not found after posting", 500);
    await distributionRepository.recordDistributionAudit({
      userId,
      principalType: requestUser.principalType,
      action: AuditAction.DISTRIBUTE,
      entityType: AuditEntityType.DISTRIBUTION,
      entityId: distribution.id,
      oldValues: {
        projectFund: oldFundSnapshot,
        financialAccount: oldAccountSnapshot,
        projectMonetaryAid: aid,
        distribution: null,
        familyReceivedMonetary: null,
        projectExpense: null,
        financialTransaction: null,
      },
      newValues: {
        projectFund: newFundSnapshot,
        financialAccount: newAccountSnapshot,
        projectMonetaryAid: aid,
        distribution: updatedDistribution,
        familyReceivedMonetary: updatedReceipt,
        projectExpense: expense,
        financialTransaction: transaction,
      },
    }, tx);

    return updatedDistribution;
  });
};

