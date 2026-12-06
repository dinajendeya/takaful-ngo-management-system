import { parseId } from "../../../common/utils/parseId.js";
import * as distributionRepository from "./distribution.repository.js";
import * as projectRepository from "../projects/project.repository.js";
import * as familyService from "../../family/family/family.service.js";
import * as projectFundRepository from "../funds/fund.repository.js";
import * as monetaryAidRepository from "../monetary-aids/monetary-aid.repository.js";
import * as projectExpenseRepository from "../expenses/expense.repository.js";
import * as financialAccountRepository from "../../financial/accounts/account.repository.js";
import * as financialTransactionRepository from "../../financial/transactions/transaction.repository.js";
import type {
  CreateDistributionDto,
  CreateDistributionData,
  CreateMonetaryDistributionDto,
  ListDistributionsQuery,
} from "./distribution.types.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import {
  AuditAction,
  AuditEntityType,
  FinancialTransactionType,
  ProjectExpenseCategory,
  ProjectParcelStatus,
  ProjectStatus,
  UserRole,
} from "../../../generated/prisma/enums.js";
import { prisma } from "../../../lib/prisma.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { getPagination, buildPaginationMeta } from "../../../common/utils/pagination.js";

const forbidden = () => Object.assign(new Error("Forbidden"), { status: 403 });

const requireRole = (actor: AuthUser, ...roles: UserRole[]) => {
  if (!actor.role || !roles.includes(actor.role)) throw forbidden();
};

const getBranchScope = (actor: AuthUser) => {
  if (actor.role !== UserRole.BRANCH_MANAGER && actor.role !== UserRole.DISTRIBUTOR) {
    return undefined;
  }
  if (!actor.branchId) throw forbidden();
  return parseId(actor.branchId);
};

const financialAccountSnapshot = async (id: bigint, tx: Prisma.TransactionClient) => {
  const account = await financialAccountRepository.findById(id, tx);
  if (!account) throw new Error("Financial account not found");
  const [balance, totalReceived, totalSpent] = await Promise.all([
    financialAccountRepository.calculateBalance(id, tx),
    financialAccountRepository.calculateTotalReceived(id, tx),
    financialAccountRepository.calculateTotalSpent(id, tx),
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

export const create = async (data: CreateDistributionDto, requestUser: AuthUser) =>
  prisma.$transaction(async (tx) => {
    requireRole(requestUser, UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.DISTRIBUTOR);
    const familyId = parseId(data.familyId);
    const projectId = parseId(data.projectId);
    const parcelTemplateIds = data.parcelTemplateIds.map(parseId);
    if (new Set(parcelTemplateIds.map((id) => id.toString())).size !== parcelTemplateIds.length) {
      throw new Error("Duplicate parcel templates are not allowed");
    }

    const family = await familyService.getFamilyForDistribution(familyId.toString());
    if (!family) throw new Error("Family not found");

    const branchScope = getBranchScope(requestUser);
    if (branchScope !== undefined && family.branchId !== branchScope) {
      throw new Error("You can only distribute aid to families within your own branch");
    }

    const project = await tx.project.findUnique({ where: { id: projectId }, select: { id: true, status: true } });
    if (!project) throw new Error("Project not found");
    if (project.status !== ProjectStatus.ACTIVE) throw new Error("Only active projects can distribute parcels");

    await projectRepository.lockDistributionRows(projectId, parcelTemplateIds, family.branchId, tx);
    const oldProjectParcels = await Promise.all(
      parcelTemplateIds.map((parcelTemplateId) =>
        projectRepository.findParcel(projectId, parcelTemplateId, tx),
      ),
    );
    const projectParcels = await tx.projectParcel.findMany({
      where: { projectId, parcelTemplateId: { in: parcelTemplateIds } },
      include: {
        allocations: {
          where: { inventory: { branchId: family.branchId } },
          include: {
            inventory: {
              include: {
                inventoryParcels: {
                  where: { parcelTemplateId: { in: parcelTemplateIds } },
                },
              },
            },
          },
          orderBy: { inventoryId: "asc" },
        },
      },
    });
    const projectParcelByTemplate = new Map(
      projectParcels.map((projectParcel) => [projectParcel.parcelTemplateId.toString(), projectParcel]),
    );
    const oldInventoryStocks = [];
    const allocationByTemplate = new Map<string, { id: bigint; projectParcelId: bigint; inventoryId: bigint }>();

    for (const parcelTemplateId of parcelTemplateIds) {
      const projectParcel = projectParcelByTemplate.get(parcelTemplateId.toString());
      if (!projectParcel) throw new Error("This parcel is not part of the selected project");
      if (projectParcel.status !== ProjectParcelStatus.ACTIVE) throw new Error("A selected parcel is not active");

      const allocation = projectParcel.allocations.find((candidate) =>
        candidate.availableQuantity > 0
        && candidate.inventory.inventoryParcels.some((stock) =>
          stock.parcelTemplateId === parcelTemplateId && stock.quantity > 0,
        ),
      );
      if (!allocation) throw new Error("No available parcels in this branch's inventories");
      const inventoryStock = allocation.inventory.inventoryParcels.find(
        (stock) => stock.parcelTemplateId === parcelTemplateId,
      );
      if (!inventoryStock) throw new Error("Inventory parcel stock was not found");
      oldInventoryStocks.push(inventoryStock);
      allocationByTemplate.set(parcelTemplateId.toString(), {
        id: allocation.id,
        projectParcelId: projectParcel.id,
        inventoryId: allocation.inventoryId,
      });

      const existingReceipt = await tx.familyReceivedParcel.findFirst({
        where: {
          familyId,
          allocation: { projectParcelId: projectParcel.id },
          distribution: { projectId },
        },
        select: { id: true },
      });
      if (existingReceipt) throw new Error("This family has already received a selected parcel for this project");
    }

    const createData: CreateDistributionData = {
      familyId,
      branchId: family.branchId,
      projectId,
      projectParcelAllocationIds: parcelTemplateIds.map((parcelTemplateId) => {
        const allocation = allocationByTemplate.get(parcelTemplateId.toString());
        if (!allocation) throw new Error("Project parcel allocation was not selected");
        return allocation.id;
      }),
      distributedById: parseId(requestUser.sub),
      ...(data.notes !== undefined && { notes: data.notes }),
    };
    const distribution = await distributionRepository.create(createData, tx);

    for (const parcelTemplateId of parcelTemplateIds) {
      const allocation = allocationByTemplate.get(parcelTemplateId.toString());
      const projectParcel = projectParcelByTemplate.get(parcelTemplateId.toString());
      if (!allocation || !projectParcel) throw new Error("Project parcel allocation was not selected");

      const inventoryDecrement = await tx.inventoryParcel.updateMany({
        where: {
          inventoryId: allocation.inventoryId,
          parcelTemplateId,
          quantity: { gt: 0 },
        },
        data: { quantity: { decrement: 1 } },
      });
      if (inventoryDecrement.count !== 1) throw new Error("No inventory stock remains for the selected parcel");

      const allocationDecrement = await tx.projectParcelAllocation.updateMany({
        where: { id: allocation.id, availableQuantity: { gt: 0 } },
        data: {
          availableQuantity: { decrement: 1 },
          beneficiariesCount: { increment: 1 },
        },
      });
      if (allocationDecrement.count !== 1) throw new Error("No project-allocated stock remains for the selected parcel");
      await projectRepository.recalculateParcelStatus(projectParcel.id, tx);
    }

    const parcels = await tx.projectParcel.findMany({
      where: { projectId },
      select: { status: true },
    });
    const projectStatus = projectRepository.evaluateProjectStatus(parcels.map((parcel) => parcel.status));
    await tx.project.update({ where: { id: projectId }, data: { status: projectStatus } });

    const newProjectParcels = await projectRepository.findProjectParcels(projectId, undefined, tx);
    const newInventoryStocks = await tx.inventoryParcel.findMany({
      where: {
        OR: oldInventoryStocks.map((stock) => ({
          inventoryId: stock.inventoryId,
          parcelTemplateId: stock.parcelTemplateId,
        })),
      },
    });
    await recordAudit({
      userId: parseId(requestUser.sub),
      principalType: requestUser.principalType,
      action: AuditAction.DISTRIBUTE,
      entityType: AuditEntityType.DISTRIBUTION,
      entityId: parseId(distribution.id.toString()),
      oldValues: {
        projectStatus: project.status,
        projectParcels: oldProjectParcels,
        inventoryStocks: oldInventoryStocks,
      },
      newValues: {
        distribution: distribution,
        projectStatus,
        projectParcels: newProjectParcels,
        inventoryStocks: newInventoryStocks,
      },
    }, tx);

    return distribution;
  });

export const createMonetary = async (
  data: CreateMonetaryDistributionDto,
  requestUser: AuthUser,
) => {
  requireRole(
    requestUser,
    UserRole.ADMIN,
    UserRole.FINANCE_MANAGER,
    UserRole.BRANCH_MANAGER,
    UserRole.DISTRIBUTOR,
  );
  const projectId = parseId(data.projectId);
  const familyId = parseId(data.familyId);
  const userId = parseId(requestUser.sub);
  const aidIds = data.monetaries.map((aid) => parseId(aid.projectMonetaryAidId));
  if (new Set(aidIds.map((id) => id.toString())).size !== aidIds.length) {
    throw new Error("Duplicate monetary aids are not allowed");
  }

  return prisma.$transaction(async (tx) => {
    const family = await familyService.getFamilyForDistribution(familyId.toString());
    if (!family) throw new Error("Family not found");
    const branchScope = getBranchScope(requestUser);
    if (branchScope !== undefined && family.branchId !== branchScope) {
      throw new Error("You can only distribute aid to families within your own branch");
    }

    const project = await tx.project.findUnique({
      where: { id: projectId },
      select: { id: true, status: true },
    });
    if (!project) throw new Error("Project not found");
    if (project.status !== ProjectStatus.ACTIVE) {
      throw new Error("Only active projects can distribute monetary aid");
    }

    const initialAids = await tx.projectMonetaryAid.findMany({
      where: { id: { in: aidIds } },
      include: {
        projectFund: {
          include: { financialAccount: true },
        },
      },
    });
    if (initialAids.length !== aidIds.length) throw new Error("A selected monetary aid was not found");
    if (initialAids.some((aid) => aid.projectId !== projectId)) {
      throw new Error("A selected monetary aid does not belong to the selected project");
    }

    const accountIds = [...new Set(initialAids.map((aid) => aid.projectFund.financialAccountId))]
      .sort((left, right) => left < right ? -1 : left > right ? 1 : 0);
    const fundIds = [...new Set(initialAids.map((aid) => aid.projectFundId))]
      .sort((left, right) => left < right ? -1 : left > right ? 1 : 0);
    for (const accountId of accountIds) {
      await financialAccountRepository.lockForPosting(accountId, tx);
    }
    await projectRepository.lockForFinancialPosting(projectId, tx);
    for (const fundId of fundIds) {
      await projectFundRepository.lockForPosting(fundId, tx);
    }
    for (const aidId of [...aidIds].sort((left, right) => left < right ? -1 : left > right ? 1 : 0)) {
      await monetaryAidRepository.lockForDistribution(aidId, tx);
    }

    const aids = await tx.projectMonetaryAid.findMany({
      where: { id: { in: aidIds } },
      include: {
        projectFund: {
          include: { financialAccount: true },
        },
      },
    });
    const existingReceipt = await tx.familyReceivedMonetary.findFirst({
      where: { familyId, projectMonetaryAidId: { in: aidIds } },
      select: { id: true },
    });
    if (existingReceipt) throw new Error("Family has already received this monetary aid");

    const totalByFund = new Map<string, Prisma.Decimal>();
    const totalByAccount = new Map<string, Prisma.Decimal>();
    for (const aid of aids) {
      const account = aid.projectFund.financialAccount;
      if (!account.isActive) throw new Error("Financial account is not active");
      if (account.currency !== aid.currency) {
        throw new Error("Monetary aid currency must match its project fund account currency");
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
        throw new Error("Insufficient funds in Project Fund");
      }
    }
    for (const [accountKey, amount] of totalByAccount) {
      const snapshot = oldAccountsById.get(accountKey);
      if (!snapshot || snapshot.balance.lessThan(amount)) {
        throw new Error("Insufficient funds in Project Fund");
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
      if (!receipt) throw new Error("Monetary aid receipt was not created");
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
      distributionRepository.findById(distribution.id, tx),
    ]);
    if (!updatedDistribution) throw new Error("Distribution record not found after monetary aid posting");
    const newFundsById = new Map(newFundSnapshots);
    const newAccountsById = new Map(newAccountSnapshots);

    await recordAudit({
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

export const list = async (query: ListDistributionsQuery, requestUser: AuthUser) => {
  if (query.monetaryOnly && query.inventoryOnly) {
    throw new Error("A distribution cannot be both monetary and inventory");
  }
  requireRole(
    requestUser,
    ...(query.monetaryOnly
      ? [
          UserRole.ADMIN,
          UserRole.FINANCE_MANAGER,
          UserRole.BRANCH_MANAGER,
          UserRole.DISTRIBUTOR,
          UserRole.PROJECT_MANAGER,
        ]
      : query.inventoryOnly
        ? [
            UserRole.ADMIN,
            UserRole.INVENTORY_MANAGER,
            UserRole.BRANCH_MANAGER,
            UserRole.DISTRIBUTOR,
            UserRole.PROJECT_MANAGER,
          ]
        : [
            UserRole.ADMIN,
            UserRole.BRANCH_MANAGER,
            UserRole.DISTRIBUTOR,
            UserRole.PROJECT_MANAGER,
          ]),
  );
  const branchId = getBranchScope(requestUser);
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const filters = {
    ...(branchId !== undefined && { branchId }),
    ...(requestUser.role === UserRole.DISTRIBUTOR && { distributedById: parseId(requestUser.sub) }),
    ...(requestUser.role === UserRole.PROJECT_MANAGER && { projectManagerId: parseId(requestUser.sub) }),
    ...(query.projectId && { projectId: parseId(query.projectId) }),
    ...(query.monetaryOnly && { monetaryOnly: true }),
    ...(query.inventoryOnly && { inventoryOnly: true }),
  };
  const [data, total] = await Promise.all([
    distributionRepository.findMany(filters, skip, take),
    distributionRepository.count(filters),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

export const listForProject = async (
  projectIdValue: string,
  query: ListDistributionsQuery,
  requestUser: AuthUser,
) => {
  requireRole(requestUser, UserRole.ADMIN, UserRole.PROJECT_MANAGER);
  const projectId = parseId(projectIdValue);
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, projectManagerId: true },
  });
  if (!project) throw new Error("Project not found");
  if (
    requestUser.role === UserRole.PROJECT_MANAGER
    && project.projectManagerId !== parseId(requestUser.sub)
  ) {
    throw forbidden();
  }
  return list({ ...query, projectId: projectId.toString() }, requestUser);
};

export const getById = async (id: string, requestUser: AuthUser) => {
  requireRole(
    requestUser,
    UserRole.ADMIN,
    UserRole.BRANCH_MANAGER,
    UserRole.DISTRIBUTOR,
    UserRole.PROJECT_MANAGER,
  );
  const distribution = await distributionRepository.findById(parseId(id));
  if (!distribution) throw new Error("Distribution record not found");
  const branchScope = getBranchScope(requestUser);
  if (branchScope !== undefined && distribution.branchId !== branchScope) {
    throw forbidden();
  }
  if (
    requestUser.role === UserRole.DISTRIBUTOR
    && distribution.distributedById !== parseId(requestUser.sub)
  ) {
    throw forbidden();
  }
  if (
    requestUser.role === UserRole.PROJECT_MANAGER
    && distribution.project.projectManagerId !== parseId(requestUser.sub)
  ) {
    throw forbidden();
  }
  return distribution;
};
