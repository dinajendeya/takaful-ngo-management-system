import * as branchRepository from "./branch.repository.js";
import { PrincipalType, type AuthUser } from "../../common/types/auth-user.js";
import { recordAudit } from "../../common/utils/audit.js";
import { parseId } from "../../common/utils/parseId.js";
import { AuditAction, AuditEntityType, UserRole } from "../../generated/prisma/enums.js";
import { prisma } from "../../lib/prisma.js";
import type { CreateBranchDto, UpdateBranchDto } from "./branch.schema.js";

const assertBranchReader = (requestUser: AuthUser) => {
  if (
    requestUser.principalType !== PrincipalType.USER ||
    (requestUser.role !== UserRole.ADMIN && requestUser.role !== UserRole.BRANCH_MANAGER)
  ) {
    throw new Error("Forbidden");
  }
};

const assertBranchAdmin = (requestUser: AuthUser) => {
  if (requestUser.principalType !== PrincipalType.USER || requestUser.role !== UserRole.ADMIN) {
    throw new Error("Forbidden");
  }
};

const getManagerBranchId = (requestUser: AuthUser) =>
  requestUser.branchId ? parseId(requestUser.branchId) : null;

const toBranchSummary = ({ id: _id, ...branch }: NonNullable<Awaited<ReturnType<typeof branchRepository.findById>>>) =>
  branch;

export const createBranch = async (data: CreateBranchDto, requestUser: AuthUser) => {
  assertBranchAdmin(requestUser);
  const existingBranch = await branchRepository.findByName(data.name);
  if (existingBranch) throw new Error("Branch with this name already exists");

  const userId = parseId(requestUser.sub);
  return prisma.$transaction(async (tx) => {
    const branch = await branchRepository.create(data, tx);
    await recordAudit({
      userId,
      action: AuditAction.CREATE,
      entityType: AuditEntityType.BRANCH,
      entityId: branch.id,
      newValues: { name: branch.name, governorate: branch.governorate },
    }, tx);
    return branch;
  });
};

export const getBranches = async (requestUser: AuthUser) => {
  assertBranchReader(requestUser);
  if (requestUser.role === UserRole.ADMIN) return branchRepository.findManyWithDetails();

  const branches = await branchRepository.findMany();
  const managerBranchId = getManagerBranchId(requestUser);
  const managerBranch = managerBranchId
    ? await branchRepository.findByIdWithDetails(managerBranchId)
    : null;

  return branches.map((branch) =>
    managerBranchId === branch.id && managerBranch ? managerBranch : toBranchSummary(branch),
  );
};

export const getBranchById = async (id: string, requestUser: AuthUser) => {
  assertBranchReader(requestUser);
  const branchId = parseId(id);
  const managerBranchId = requestUser.role === UserRole.BRANCH_MANAGER
    ? getManagerBranchId(requestUser)
    : null;
  const branch = requestUser.role === UserRole.ADMIN || managerBranchId === branchId
    ? await branchRepository.findByIdWithDetails(branchId)
    : await branchRepository.findById(branchId);
  if (!branch) throw new Error("Branch not found");

  return requestUser.role === UserRole.BRANCH_MANAGER && managerBranchId !== branchId
    ? toBranchSummary(branch)
    : branch;
};

export const findBranchById = async (id: string) =>
  branchRepository.findById(parseId(id));

export const updateBranch = async (id: string, data: UpdateBranchDto, requestUser: AuthUser) => {
  assertBranchAdmin(requestUser);
  const branchId = parseId(id);
  const userId = parseId(requestUser.sub);
  return prisma.$transaction(async (tx) => {
    const oldBranch = await branchRepository.findById(branchId, tx);
    if (!oldBranch) throw new Error("Branch not found");
    const updatedBranch = await branchRepository.update(branchId, data, tx);
    await recordAudit({
      userId,
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.BRANCH,
      entityId: branchId,
      oldValues: { name: oldBranch.name, governorate: oldBranch.governorate },
      newValues: { name: updatedBranch.name, governorate: updatedBranch.governorate },
    }, tx);
    return updatedBranch;
  });
};

export const activateBranch = async (id: string, requestUser: AuthUser) => {
  assertBranchAdmin(requestUser);
  const branchId = parseId(id);
  const userId = parseId(requestUser.sub);
  return prisma.$transaction(async (tx) => {
    const oldBranch = await branchRepository.findById(branchId, tx);
    if (!oldBranch) throw new Error("Branch not found");
    const branch = await branchRepository.activate(branchId, tx);
    await recordAudit({
      userId,
      action: AuditAction.ACTIVATE,
      entityType: AuditEntityType.BRANCH,
      entityId: branchId,
      oldValues: { isActive: oldBranch.isActive },
      newValues: { isActive: branch.isActive },
    }, tx);
    return branch;
  });
};

export const deactivateBranch = async (id: string, requestUser: AuthUser) => {
  assertBranchAdmin(requestUser);
  const branchId = parseId(id);
  const userId = parseId(requestUser.sub);
  return prisma.$transaction(async (tx) => {
    const oldBranch = await branchRepository.findById(branchId, tx);
    if (!oldBranch) throw new Error("Branch not found");
    const branch = await branchRepository.deactivate(branchId, tx);
    await recordAudit({
      userId,
      action: AuditAction.DEACTIVATE,
      entityType: AuditEntityType.BRANCH,
      entityId: branchId,
      oldValues: { isActive: oldBranch.isActive },
      newValues: { isActive: branch.isActive },
    }, tx);
    return branch;
  });
};
