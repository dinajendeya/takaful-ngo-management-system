import * as branchRepository from "./branch.repository.js";
import type { AuthUser } from "../../common/types/auth-user.js";
import { recordAudit } from "../../common/utils/audit.js";
import { parseId } from "../../common/utils/parseId.js";
import { AppError } from "../../common/utils/AppError.js";
import { AuditAction, AuditEntityType, UserRole } from "../../generated/prisma/enums.js";
import { prisma } from "../../lib/prisma.js";
import { buildPaginationMeta, getPagination } from "../../common/utils/pagination.js";
import { branchScope } from "../../common/policies/branch.policy.js";
import type { CreateBranchDto, ListBranchesQuery, UpdateBranchDto } from "./branch.types.js";

const getManagerBranchId = (requestUser: AuthUser) =>
  branchScope(requestUser);

// Strips sensitive details for branch managers viewing other branches.
const toBranchSummary = ({ id: _id, ...branch }: NonNullable<Awaited<ReturnType<typeof branchRepository.findById>>>) =>
  branch;

export const createBranch = async (data: CreateBranchDto, requestUser: AuthUser) => {
  const existingBranch = await branchRepository.findByName(data.name);
  if (existingBranch) throw new AppError("Branch with this name already exists", 409);

  const userId = parseId(requestUser.sub);
  return prisma.$transaction(async (tx) => {
    const branch = await branchRepository.create(data, tx);
    await recordAudit({
      userId,
      principalType: requestUser.principalType,
      action: AuditAction.CREATE,
      entityType: AuditEntityType.BRANCH,
      entityId: branch.id,
      branchId: branch.id,
      newValues: branch,
    }, tx);
    return branch;
  });
};

export const getBranches = async (requestUser: AuthUser, query: ListBranchesQuery) => {
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const managerBranchId = requestUser.role === UserRole.BRANCH_MANAGER
    ? getManagerBranchId(requestUser)
    : undefined;
  const filters = {
    ...(query.search !== undefined && { search: query.search }),
    ...(query.governorate !== undefined && { governorate: query.governorate }),
    ...(query.isActive !== undefined && { isActive: query.isActive }),
  };
  const [branches, total] = await Promise.all([
    requestUser.role === UserRole.ADMIN
      ? branchRepository.findManyWithDetails(filters, skip, take)
      : branchRepository.findMany(filters, skip, take),
    branchRepository.count(filters),
  ]);

  // Admins see all branches with full details
  if (requestUser.role === UserRole.ADMIN) {
    return { data: branches, meta: buildPaginationMeta(total, page, limit) };
  }

  // Branch Managers see their own branch in full, and others as summaries
  const managerBranch = managerBranchId
    ? await branchRepository.findByIdWithDetails(managerBranchId)
    : null;

  const data = branches.map((branch) =>
    managerBranchId === branch.id && managerBranch ? managerBranch : toBranchSummary(branch),
  );
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

export const getBranchById = async (id: string, requestUser: AuthUser) => {
  const branchId = parseId(id);
  const managerBranchId = requestUser.role === UserRole.BRANCH_MANAGER
    ? getManagerBranchId(requestUser)
    : undefined;
  
  const branch = requestUser.role === UserRole.ADMIN || managerBranchId === branchId
    ? await branchRepository.findByIdWithDetails(branchId)
    : await branchRepository.findById(branchId);
    
  if (!branch) throw new AppError("Branch not found", 404);

  return requestUser.role === UserRole.BRANCH_MANAGER && managerBranchId !== branchId
    ? toBranchSummary(branch)
    : branch;
};

export const findBranchById = async (id: string) =>
  branchRepository.findById(parseId(id));

export const updateBranch = async (id: string, data: UpdateBranchDto, requestUser: AuthUser) => {
  const branchId = parseId(id);
  const userId = parseId(requestUser.sub);
  
  return prisma.$transaction(async (tx) => {
    const oldBranch = await branchRepository.findById(branchId, tx);
    if (!oldBranch) throw new AppError("Branch not found", 404);
    
    const updatedBranch = await branchRepository.update(branchId, data, tx);
    
    await recordAudit({
      userId,
      principalType: requestUser.principalType,
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.BRANCH,
      entityId: branchId,
      branchId,
      oldValues: oldBranch,
      newValues: updatedBranch,
    }, tx);
    
    return updatedBranch;
  });
};

export const activateBranch = async (id: string, requestUser: AuthUser) => {
  const branchId = parseId(id);
  const userId = parseId(requestUser.sub);
  
  return prisma.$transaction(async (tx) => {
    const oldBranch = await branchRepository.findById(branchId, tx);
    if (!oldBranch) throw new AppError("Branch not found", 404);
    
    const branch = await branchRepository.activate(branchId, tx);
    
    await recordAudit({
      userId,
      principalType: requestUser.principalType,
      action: AuditAction.ACTIVATE,
      entityType: AuditEntityType.BRANCH,
      entityId: branchId,
      branchId,
      oldValues: oldBranch,
      newValues: branch,
    }, tx);
    
    return branch;
  });
};

export const deactivateBranch = async (id: string, requestUser: AuthUser) => {
  const branchId = parseId(id);
  const userId = parseId(requestUser.sub);
  
  return prisma.$transaction(async (tx) => {
    const oldBranch = await branchRepository.findById(branchId, tx);
    if (!oldBranch) throw new AppError("Branch not found", 404);
    
    const branch = await branchRepository.deactivate(branchId, tx);
    
    await recordAudit({
      userId,
      principalType: requestUser.principalType,
      action: AuditAction.DEACTIVATE,
      entityType: AuditEntityType.BRANCH,
      entityId: branchId,
      branchId,
      oldValues: oldBranch,
      newValues: branch,
    }, tx);
    
    return branch;
  });
};