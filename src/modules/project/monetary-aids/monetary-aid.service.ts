import { parseId } from "../../../common/utils/parseId.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { AuditAction, AuditEntityType, UserRole } from "../../../generated/prisma/enums.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { prisma } from "../../../lib/prisma.js";
import * as accountRepository from "../../financial/accounts/account.repository.js";
import * as projectFundRepository from "../funds/fund.repository.js";
import * as monetaryAidRepository from "./monetary-aid.repository.js";
import type { CreateProjectMonetaryAidDto } from "./monetary-aid.types.js";

const requireRole = (actor: AuthUser, ...roles: UserRole[]) => {
  if (!actor.role || !roles.includes(actor.role)) {
    throw Object.assign(new Error("Forbidden"), { status: 403 });
  }
};

const getProject = async (projectId: bigint, actor: AuthUser) => {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    select: { id: true, projectManagerId: true },
  });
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

  return prisma.$transaction(async (tx) => {
    const project = await tx.project.findUnique({
      where: { id: projectId },
      select: { id: true },
    });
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

    await recordAudit({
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
  requireRole(actor, UserRole.ADMIN, UserRole.FINANCE_MANAGER, UserRole.PROJECT_MANAGER);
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
