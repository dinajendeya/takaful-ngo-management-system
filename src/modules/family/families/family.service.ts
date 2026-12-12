import { randomBytes } from "node:crypto";
import { hashPassword } from "../../../common/utils/password.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { parseId } from "../../../common/utils/parseId.js";
import { AppError } from "../../../common/utils/AppError.js";
import { AuditAction, AuditEntityType, FamilyStatus, UserRole } from "../../../generated/prisma/enums.js";
import { PrincipalType, type AuthUser } from "../../../common/types/auth-user.js";
import { prisma } from "../../../lib/prisma.js";
import * as branchService from "../../branches/branch.service.js";
import * as familyRepository from "./family.repository.js";
import { buildPaginationMeta, getPagination } from "../../../common/utils/pagination.js";
import type { CreateEmployeeFamilyDto, ListFamiliesQuery, UpdateFamilyDto } from "./family.types.js";

export const assertFamilyAccess = async (familyId: bigint, actor: AuthUser, edit = false) => {
  const family = await familyRepository.findFamilyById(familyId);
  if (!family) throw new AppError("Family not found", 404);
  if (actor.principalType === PrincipalType.FAMILY) {
    if (parseId(actor.sub) !== family.id || edit) throw new AppError("Forbidden", 403);
    return family;
  }
  if (
    actor.role === UserRole.BRANCH_MANAGER
    && (!actor.branchId || parseId(actor.branchId) !== family.branchId)
  ) {
    throw new AppError("Forbidden", 403);
  }
  if (edit && actor.role === UserRole.FIELD_RESEARCHER && family.status !== FamilyStatus.PENDING) {
    throw new AppError("Field researchers can only edit pending families", 400);
  }
  return family;
};

export const getFamilyForRequest = async (id: string) =>
  familyRepository.findFamilyWithEverything(parseId(id));

export const getFamilyForDistribution = async (id: string) => {
  const family = await familyRepository.findFamilyById(parseId(id));
  if (!family) throw new AppError("Family not found", 404);
  return family;
};

export const findFamilyByPrimaryPhone = async (phone: string) =>
  familyRepository.findFamilyByPhone(phone);

export const findFamilyByEmergencyPhone = async (phone: string) =>
  familyRepository.findFamilyByEmergencyPhone(phone);

export const findBranchById = async (id: string) =>
  branchService.findBranchById(id);

export const createFamily = async (data: CreateEmployeeFamilyDto, actor: AuthUser) => {
  const payload = data;
  const branchId = parseId(payload.branchId);
  const branch = await branchService.findBranchById(branchId.toString());
  if (!branch) throw new AppError("Branch not found", 404);
  if (
    actor.role === UserRole.BRANCH_MANAGER
    && (!actor.branchId || parseId(actor.branchId) !== branchId)
  ) {
    throw new AppError("Forbidden", 403);
  }
  if (await familyRepository.findFamilyByPhone(payload.primaryPhone)) {
    throw new AppError("Family with this primary phone already exists", 409);
  }
  if (payload.emergencyPhone && await familyRepository.findFamilyByEmergencyPhone(payload.emergencyPhone)) {
    throw new AppError("Family with this emergency phone already exists", 409);
  }
  const temporaryPassword = randomBytes(9).toString("base64url");
  const passwordHash = await hashPassword(temporaryPassword);
  const userId = parseId(actor.sub);
  const family = await prisma.$transaction(async (tx) => {
    const createdFamily = await familyRepository.createFamily({
      branchId,
      createdById: userId,
      passwordHash,
      primaryPhone: payload.primaryPhone,
      ...(payload.emergencyPhone !== undefined && { emergencyPhone: payload.emergencyPhone }),
      originalAddress: payload.originalAddress,
      currentAddress: payload.currentAddress,
    }, tx);
    await recordAudit({
      userId,
      principalType: actor.principalType,
      action: AuditAction.CREATE,
      entityType: AuditEntityType.FAMILY,
      entityId: parseId(createdFamily.id.toString()),
      branchId: createdFamily.branchId,
      newValues: createdFamily,
    }, tx);
    return createdFamily;
  });
  return { family, temporaryPassword };
};

export const getFamilyById = async (id: string, actor: AuthUser) => assertFamilyAccess(parseId(id), actor);

export const getFamilies = async (query: ListFamiliesQuery, actor: AuthUser) => {
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const branchId = actor.role === UserRole.BRANCH_MANAGER
    ? actor.branchId ? parseId(actor.branchId) : undefined
    : query.branchId ? parseId(query.branchId) : undefined;
  if (actor.role === UserRole.BRANCH_MANAGER && !branchId) {
    throw new AppError("Forbidden", 403);
  }
  if (actor.role === UserRole.BRANCH_MANAGER && query.branchId && parseId(query.branchId) !== branchId) {
    throw new AppError("Forbidden", 403);
  }
  const filters = {
    ...(query.status && { status: query.status }),
    ...(branchId && { branchId }),
    ...(query.primaryPhone && { primaryPhone: query.primaryPhone }),
  };
  const [data, total] = await Promise.all([
    familyRepository.findManyFamilies(filters, skip, take),
    familyRepository.countFamilies(filters),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

export const updateFamily = async (id: string, data: UpdateFamilyDto, actor: AuthUser) => {
  const familyId = parseId(id);
  await assertFamilyAccess(familyId, actor, true);
  const payload = data;
  if (payload.branchId) {
    const branchId = parseId(payload.branchId);
    if (!(await branchService.findBranchById(branchId.toString()))) {
      throw new AppError("Branch not found", 404);
    }
    if (
      actor.role === UserRole.BRANCH_MANAGER
      && (!actor.branchId || parseId(actor.branchId) !== branchId)
    ) {
      throw new AppError("Forbidden", 403);
    }
  }
  if (payload.primaryPhone) {
    const existing = await familyRepository.findFamilyByPhone(payload.primaryPhone);
    if (existing && existing.id !== familyId) {
      throw new AppError("Family with this primary phone already exists", 409);
    }
  }
  if (payload.emergencyPhone) {
    const existing = await familyRepository.findFamilyByEmergencyPhone(payload.emergencyPhone);
    if (existing && existing.id !== familyId) {
      throw new AppError("Family with this emergency phone already exists", 409);
    }
  }
  const { originalAddress, currentAddress, password, branchId, ...fields } = payload;
  const passwordHash = password ? await hashPassword(password) : undefined;
  const userId = parseId(actor.sub);
  return prisma.$transaction(async (tx) => {
    const oldFamily = await familyRepository.findFamilyWithEverything(familyId, tx);
    if (!oldFamily) throw new AppError("Family not found", 404);
    await familyRepository.updateFamilyAggregate(familyId, {
      ...(Object.keys(fields).length || passwordHash || branchId ? { family: { ...fields, ...(passwordHash && { passwordHash }), ...(branchId && { branchId: parseId(branchId) }) } } : {}),
      ...(originalAddress || currentAddress ? { addresses: { ...(originalAddress && { originalAddress }), ...(currentAddress && { currentAddress }) } } : {}),
    }, tx);
    const updatedFamily = await familyRepository.findFamilyById(familyId, tx);
    if (!updatedFamily) throw new AppError("Family not found", 404);
    await recordAudit({
      userId,
      principalType: actor.principalType,
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.FAMILY,
      entityId: parseId(familyId.toString()),
      branchId: updatedFamily.branchId,
      oldValues: oldFamily,
      newValues: updatedFamily
    }, tx);
    return updatedFamily;
  });
};

export const verifyFamily = async (familyId: string, verifiedById: string, actor: AuthUser) => {
  const family = await assertFamilyAccess(parseId(familyId), actor, true);
  if (family.status === FamilyStatus.VERIFIED) throw new AppError("Family is already verified", 400);
  if (family.status === FamilyStatus.REJECTED) throw new AppError("Rejected family cannot be verified", 400);
  const userId = parseId(actor.sub);
  return prisma.$transaction(async (tx) => {
    const oldFamily = await familyRepository.findFamilyById(family.id, tx);
    if (!oldFamily) throw new AppError("Family not found", 404);
    if (oldFamily.status === FamilyStatus.VERIFIED) throw new AppError("Family is already verified", 400);
    if (oldFamily.status === FamilyStatus.REJECTED) throw new AppError("Rejected family cannot be verified", 400);
    const verifiedFamily = await familyRepository.verifyFamily(family.id, parseId(verifiedById), tx);
    await recordAudit({
      userId,
      principalType: actor.principalType,
      action: AuditAction.VERIFY,
      entityType: AuditEntityType.FAMILY,
      entityId: parseId(verifiedFamily.id.toString()),
      branchId: verifiedFamily.branchId,
      oldValues: { status: oldFamily.status },
      newValues: { status: verifiedFamily.status },
    }, tx);
    return verifiedFamily;
  });
};

export const rejectFamily = async (familyId: string, verifiedById: string, actor: AuthUser) => {
  const family = await assertFamilyAccess(parseId(familyId), actor, true);
  const userId = parseId(actor.sub);
  return prisma.$transaction(async (tx) => {
    const oldFamily = await familyRepository.findFamilyById(family.id, tx);
    if (!oldFamily) throw new AppError("Family not found", 404);
    if (oldFamily.status === FamilyStatus.VERIFIED) {
      throw new AppError("Verified family cannot be rejected", 400);
    }
    const rejectedFamily = await familyRepository.rejectFamily(family.id, parseId(verifiedById), tx);
    await recordAudit({
      userId,
      principalType: actor.principalType,
      action: AuditAction.REJECT,
      entityType: AuditEntityType.FAMILY,
      entityId: parseId(rejectedFamily.id.toString()),
      branchId: rejectedFamily.branchId,
      oldValues: { status: oldFamily.status },
      newValues: { status: rejectedFamily.status },
    }, tx);
    return rejectedFamily;
  });
};

export const softDeleteFamily = async (familyId: string, actor: AuthUser) => {
  const id = parseId(familyId);
  const userId = parseId(actor.sub);
  return prisma.$transaction(async (tx) => {
    const family = await familyRepository.findFamilyById(id, tx);
    if (!family) throw new AppError("Family not found", 404);
    const deletedFamily = await familyRepository.softDeleteFamily(family.id, tx);
    await recordAudit({
      userId,
      principalType: actor.principalType,
      action: AuditAction.DELETE,
      entityType: AuditEntityType.FAMILY,
      entityId: parseId(deletedFamily.id.toString()),
      branchId: deletedFamily.branchId,
      oldValues: { deletedAt: family.deletedAt?.toISOString() ?? null },
      newValues: { deletedAt: deletedFamily.deletedAt?.toISOString() ?? null },
    }, tx);
    return deletedFamily;
  });
};
