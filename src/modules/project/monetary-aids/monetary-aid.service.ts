import { parseId } from "../../../common/utils/parseId.js";
import { AuditAction, AuditEntityType, ProjectMonetaryAidStatus, ProjectStatus, UserRole } from "../../../generated/prisma/enums.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import * as accountRepository from "../../financial/accounts/account.repository.js";
import * as projectFundRepository from "../project-funds/fund.repository.js";
import * as monetaryAidRepository from "./monetary-aid.repository.js";
import { AppError } from "../../../common/utils/AppError.js";
import type {
  CreateProjectMonetaryAidDto,
  UpdateProjectMonetaryAidDto,
} from "./monetary-aid.types.js";

const getProject = async (projectId: bigint, actor: AuthUser) => {
  const project = await monetaryAidRepository.findProject(projectId);
  if (!project) throw new AppError("Project not found", 404);
  if (
    actor.role === UserRole.PROJECT_MANAGER
    && project.projectManagerId?.toString() !== actor.sub
  ) {
    throw new AppError("Forbidden", 403);
  }
  return project;
};

export const create = async (
  projectIdValue: string,
  data: CreateProjectMonetaryAidDto,
  actor: AuthUser,
) => {
  const projectId = parseId(projectIdValue);
  const projectFundId = data.projectFundId == null ? null : parseId(data.projectFundId);

  return monetaryAidRepository.withTransaction(async (tx) => {
    const project = await monetaryAidRepository.findProjectForCreation(projectId, tx);
    if (!project) throw new AppError("Project not found", 404);
    if (project.status !== ProjectStatus.ACTIVE) {
      throw new AppError("Only active projects can have monetary aid created", 400);
    }
    if (projectFundId !== null) {
      const fund = await projectFundRepository.findForPosting(projectFundId, tx);
      if (!fund || fund.projectId !== projectId) {
        throw new AppError("Project fund not found", 404);
      }
    }

    const aid = await monetaryAidRepository.create({
      projectId,
      projectFundId,
      targetQuantity: data.targetQuantity,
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
      projectId,
      newValues: aid,
    }, tx);
    return aid;
  });
};

export const listByProject = async (projectIdValue: string, actor: AuthUser) => {
  const projectId = parseId(projectIdValue);
  await getProject(projectId, actor);
  const aids = await monetaryAidRepository.findManyByProjectId(projectId);

  const fundIds = [...new Set(aids.flatMap((aid) => aid.projectFundId === null ? [] : [aid.projectFundId]))];
  const fundSnapshots = await Promise.all(fundIds.map(async (fundId) => {
    const fund = await projectFundRepository.findById(fundId);
    if (!fund) throw new AppError("Project fund not found", 404);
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
    if (aid.projectFundId === null) return aid;
    const snapshot = snapshotsByFundId.get(aid.projectFundId.toString());
    if (!snapshot) throw new AppError("Project fund snapshot was not calculated", 500);
    if (!aid.projectFund) throw new AppError("Project fund not found", 404);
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
  const projectId = parseId(projectIdValue);
  const aidId = parseId(aidIdValue);
  await getProject(projectId, actor);
  const aid = await monetaryAidRepository.findByProjectAndId(projectId, aidId);
  if (!aid) throw new AppError("Project monetary aid not found", 404);
  return aid;
};

export const update = async (
  projectIdValue: string,
  aidIdValue: string,
  data: UpdateProjectMonetaryAidDto,
  actor: AuthUser,
) => {
  const projectId = parseId(projectIdValue);
  const aidId = parseId(aidIdValue);

  return monetaryAidRepository.withTransaction(async (tx) => {
    await monetaryAidRepository.lockForDistribution(aidId, tx);
    const oldAid = await monetaryAidRepository.findByProjectAndId(projectId, aidId, tx);
    if (!oldAid) throw new AppError("Project monetary aid not found", 404);
    if (oldAid.status === ProjectMonetaryAidStatus.CANCELLED) {
      throw new AppError("Cancelled monetary aid cannot be updated", 400);
    }
    if (oldAid.status === ProjectMonetaryAidStatus.COMPLETED) {
      throw new AppError("Completed monetary aid cannot be updated", 400);
    }
    if (await monetaryAidRepository.hasReceipts(aidId, tx)) {
      throw new AppError("Monetary aid cannot be updated after it has been distributed", 400);
    }

    let projectFund: { connect: { id: bigint } } | { disconnect: true } | undefined;
    if (data.projectFundId === null) {
      projectFund = { disconnect: true };
    } else if (data.projectFundId !== undefined) {
      const projectFundId = parseId(data.projectFundId);
      const fund = await projectFundRepository.findForPosting(projectFundId, tx);
      if (!fund || fund.projectId !== projectId) throw new AppError("Project fund not found", 404);
      projectFund = { connect: { id: projectFundId } };
    }

    const updatedAid = await monetaryAidRepository.update(aidId, {
      ...(projectFund !== undefined && { projectFund }),
      ...(data.targetQuantity !== undefined && { targetQuantity: data.targetQuantity }),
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
      projectId,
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
  const projectId = parseId(projectIdValue);
  const aidId = parseId(aidIdValue);

  return monetaryAidRepository.withTransaction(async (tx) => {
    await monetaryAidRepository.lockForDistribution(aidId, tx);
    const oldAid = await monetaryAidRepository.findByProjectAndId(projectId, aidId, tx);
    if (!oldAid) throw new AppError("Project monetary aid not found", 404);
    if (oldAid.status === ProjectMonetaryAidStatus.CANCELLED) {
      throw new AppError("Project monetary aid is already cancelled", 400);
    }
    if (oldAid.status === ProjectMonetaryAidStatus.COMPLETED) {
      throw new AppError("Completed monetary aid cannot be cancelled", 400);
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
      projectId,
      oldValues: oldAid,
      newValues: updatedAid,
    }, tx);
    return updatedAid;
  });
};
