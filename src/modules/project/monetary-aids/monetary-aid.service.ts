import { parseId } from "../../../common/utils/parseId.js";
import { AuditAction, AuditEntityType, ProjectMonetaryAidStatus, UserRole } from "../../../generated/prisma/enums.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import * as accountRepository from "../../financial/accounts/account.repository.js";
import * as projectFundRepository from "../project-funds/fund.repository.js";
import * as monetaryAidRepository from "./monetary-aid.repository.js";
import type {
  CreateProjectMonetaryAidDto,
  UpdateProjectMonetaryAidDto,
} from "./monetary-aid.types.js";

const requireRole = (actor: AuthUser, ...roles: UserRole[]) => {
  if (!actor.role || !roles.includes(actor.role)) {
    throw Object.assign(new Error("Forbidden"), { status: 403 });
  }
};

const getProject = async (projectId: bigint, actor: AuthUser) => {
  const project = await monetaryAidRepository.findProject(projectId);
  if (!project) throw new Error("Project not found");
  if (
    actor.role === UserRole.PROJECT_MANAGER
    && project.projectManagerId?.toString() !== actor.sub
  ) {
    throw Object.assign(new Error("Forbidden"), { status: 403 });
  }
  return project;
};

export const create = async (
  projectIdValue: string,
  data: CreateProjectMonetaryAidDto,
  actor: AuthUser,
) => {
  requireRole(actor, UserRole.ADMIN, UserRole.FINANCE_MANAGER);
  const projectId = parseId(projectIdValue);
  const projectFundId = parseId(data.projectFundId);

  return monetaryAidRepository.withTransaction(async (tx) => {
    const project = await monetaryAidRepository.findProjectForCreation(projectId, tx);
    if (!project) throw new Error("Project not found");

    const fund = await projectFundRepository.findForPosting(projectFundId, tx);
    if (!fund || fund.projectId !== projectId) throw new Error("Project fund not found");
    if (fund.financialAccount.currency !== data.currency) {
      throw new Error("Monetary aid currency must match the project fund account currency");
    }

    const aid = await monetaryAidRepository.create({
      projectId,
      projectFundId,
      amount: data.amount,
      currency: data.currency,
      ...(data.description !== undefined && { description: data.description }),
    }, tx);

    await monetaryAidRepository.recordMonetaryAidAudit({
      userId: parseId(actor.sub),
      principalType: actor.principalType,
      action: AuditAction.CREATE,
      entityType: AuditEntityType.PROJECT_MONETARY_AID,
      entityId: aid.id,
      newValues: aid,
    }, tx);
    return aid;
  });
};

export const listByProject = async (projectIdValue: string, actor: AuthUser) => {
  requireRole(
    actor,
    UserRole.ADMIN,
    UserRole.FINANCE_MANAGER,
    UserRole.BRANCH_MANAGER,
    UserRole.DISTRIBUTOR,
    UserRole.PROJECT_MANAGER,
  );
  const projectId = parseId(projectIdValue);
  await getProject(projectId, actor);
  const aids = await monetaryAidRepository.findManyByProjectId(projectId);

  const fundIds = [...new Set(aids.map((aid) => aid.projectFundId))];
  const fundSnapshots = await Promise.all(fundIds.map(async (fundId) => {
    const fund = await projectFundRepository.findById(fundId);
    if (!fund) throw new Error("Project fund not found");
    const [balance, totalReceived, totalSpent, accountBalance] = await Promise.all([
      projectFundRepository.calculateBalance(fundId),
      projectFundRepository.calculateTotalReceived(fundId),
      projectFundRepository.calculateTotalSpent(fundId),
      accountRepository.calculateBalance(fund.financialAccountId),
    ]);
    return [fundId.toString(), { balance, totalReceived, totalSpent, accountBalance }] as const;
  }));
  const snapshotsByFundId = new Map(fundSnapshots);

  return aids.map((aid) => {
    const snapshot = snapshotsByFundId.get(aid.projectFundId.toString());
    if (!snapshot) throw new Error("Project fund snapshot was not calculated");
    return {
      ...aid,
      projectFund: {
        ...aid.projectFund,
        balance: snapshot.balance,
        totalReceived: snapshot.totalReceived,
        totalSpent: snapshot.totalSpent,
        financialAccount: {
          ...aid.projectFund.financialAccount,
          balance: snapshot.accountBalance,
        },
      },
    };
  });
};

export const getById = async (
  projectIdValue: string,
  aidIdValue: string,
  actor: AuthUser,
) => {
  requireRole(
    actor,
    UserRole.ADMIN,
    UserRole.FINANCE_MANAGER,
    UserRole.BRANCH_MANAGER,
    UserRole.DISTRIBUTOR,
    UserRole.PROJECT_MANAGER,
  );
  const projectId = parseId(projectIdValue);
  const aidId = parseId(aidIdValue);
  await getProject(projectId, actor);
  const aid = await monetaryAidRepository.findByProjectAndId(projectId, aidId);
  if (!aid) throw new Error("Project monetary aid not found");
  return aid;
};

export const update = async (
  projectIdValue: string,
  aidIdValue: string,
  data: UpdateProjectMonetaryAidDto,
  actor: AuthUser,
) => {
  requireRole(actor, UserRole.ADMIN, UserRole.FINANCE_MANAGER);
  const projectId = parseId(projectIdValue);
  const aidId = parseId(aidIdValue);

  return monetaryAidRepository.withTransaction(async (tx) => {
    await monetaryAidRepository.lockForDistribution(aidId, tx);
    const oldAid = await monetaryAidRepository.findByProjectAndId(projectId, aidId, tx);
    if (!oldAid) throw new Error("Project monetary aid not found");
    if (oldAid.status === ProjectMonetaryAidStatus.CANCELLED) {
      throw new Error("Cancelled monetary aid cannot be updated");
    }
    if (await monetaryAidRepository.hasReceipts(aidId, tx)) {
      throw new Error("Monetary aid cannot be updated after it has been distributed");
    }

    const projectFundId = data.projectFundId === undefined
      ? oldAid.projectFundId
      : parseId(data.projectFundId);
    const fund = await projectFundRepository.findForPosting(projectFundId, tx);
    if (!fund || fund.projectId !== projectId) throw new Error("Project fund not found");
    const currency = data.currency ?? oldAid.currency;
    if (fund.financialAccount.currency !== currency) {
      throw new Error("Monetary aid currency must match the project fund account currency");
    }

    const updatedAid = await monetaryAidRepository.update(aidId, {
      ...(data.projectFundId !== undefined && { projectFund: { connect: { id: projectFundId } } }),
      ...(data.amount !== undefined && { amount: data.amount }),
      ...(data.currency !== undefined && { currency: data.currency }),
      ...(data.description !== undefined && { description: data.description }),
    }, tx);
    await monetaryAidRepository.recordMonetaryAidAudit({
      userId: parseId(actor.sub),
      principalType: actor.principalType,
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.PROJECT_MONETARY_AID,
      entityId: aidId,
      oldValues: oldAid,
      newValues: updatedAid,
    }, tx);
    return updatedAid;
  });
};

export const cancel = async (
  projectIdValue: string,
  aidIdValue: string,
  actor: AuthUser,
) => {
  requireRole(actor, UserRole.ADMIN, UserRole.FINANCE_MANAGER);
  const projectId = parseId(projectIdValue);
  const aidId = parseId(aidIdValue);

  return monetaryAidRepository.withTransaction(async (tx) => {
    await monetaryAidRepository.lockForDistribution(aidId, tx);
    const oldAid = await monetaryAidRepository.findByProjectAndId(projectId, aidId, tx);
    if (!oldAid) throw new Error("Project monetary aid not found");
    if (oldAid.status === ProjectMonetaryAidStatus.CANCELLED) {
      throw new Error("Project monetary aid is already cancelled");
    }
    const updatedAid = await monetaryAidRepository.updateStatus(
      aidId,
      ProjectMonetaryAidStatus.CANCELLED,
      tx,
    );
    await monetaryAidRepository.recordMonetaryAidAudit({
      userId: parseId(actor.sub),
      principalType: actor.principalType,
      action: AuditAction.CANCEL,
      entityType: AuditEntityType.PROJECT_MONETARY_AID,
      entityId: aidId,
      oldValues: oldAid,
      newValues: updatedAid,
    }, tx);
    return updatedAid;
  });
};
