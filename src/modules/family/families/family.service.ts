import { randomBytes } from "node:crypto";
import { hashPassword } from "../../../common/utils/password.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { parseId } from "../../../common/utils/parseId.js";
import { AuditAction, AuditEntityType, FamilyStatus, UserRole } from "../../../generated/prisma/enums.js";
import { PrincipalType, type AuthUser } from "../../../common/types/auth-user.js";
import { prisma } from "../../../lib/prisma.js";
import * as userService from "../../auth/users/user.service.js";
import * as branchService from "../../branches/branch.service.js";
import * as familyRepository from "./family.repository.js";
import { createEmployeeFamilySchema, updateFamilySchema } from "./family.schema.js";
import { buildPaginationMeta, getPagination } from "../../../common/utils/pagination.js";
import type { CreateEmployeeFamilyDto, ListFamiliesQuery, UpdateFamilyDto } from "./family.types.js";

const isFamilyStaffRole = (role: UserRole) => role === UserRole.ADMIN || role === UserRole.BRANCH_MANAGER || role === UserRole.FIELD_RESEARCHER;

const getStaffActor = async (actor: AuthUser) => {
  if (actor.principalType !== PrincipalType.USER) throw new Error("Forbidden");
  const user = await userService.findUserById(actor.sub);
  if (!user || !user.isActive || !isFamilyStaffRole(user.role)) throw new Error("Forbidden");
  return user;
};

export const assertFamilyAccess = async (familyId: bigint, actor: AuthUser, edit = false) => {
  const family = await familyRepository.findFamilyById(familyId);
  if (!family) throw new Error("Family not found");
  if (actor.principalType === PrincipalType.FAMILY) {
    if (parseId(actor.sub) !== family.id || edit) throw new Error("Forbidden");
    return family;
  }
  const user = await getStaffActor(actor);
  if (user.role === UserRole.BRANCH_MANAGER && user.branchId !== family.branchId) throw new Error("Family is outside your branch");
  if (edit && user.role === UserRole.FIELD_RESEARCHER && family.status !== FamilyStatus.PENDING) throw new Error("Field researchers can only edit pending families");
  return family;
};

export const getFamilyForRequest = async (id: string) =>
  familyRepository.findFamilyWithEverything(parseId(id));

export const getFamilyForDistribution = async (id: string) => {
  const family = await familyRepository.findFamilyById(parseId(id));
  if (!family) throw new Error("Family not found");
  return family;
};

export const findFamilyByPrimaryPhone = async (phone: string) =>
  familyRepository.findFamilyByPhone(phone);

export const findFamilyByEmergencyPhone = async (phone: string) =>
  familyRepository.findFamilyByEmergencyPhone(phone);

export const findBranchById = async (id: string) =>
  branchService.findBranchById(id);

export const createFamily = async (data: CreateEmployeeFamilyDto, actor: AuthUser) => {
  const user = await getStaffActor(actor);
  const payload = createEmployeeFamilySchema.parse(data);
  const branchId = parseId(payload.branchId);
  const branch = await branchService.findBranchById(branchId.toString());
  if (!branch) throw new Error("Branch not found");
  if (user.role === UserRole.BRANCH_MANAGER && user.branchId !== branchId) throw new Error("Branch is outside your access");
  if (await familyRepository.findFamilyByPhone(payload.primaryPhone)) throw new Error("Family with this primary phone already exists");
  if (payload.emergencyPhone && await familyRepository.findFamilyByEmergencyPhone(payload.emergencyPhone)) throw new Error("Family with this emergency phone already exists");
  const temporaryPassword = randomBytes(9).toString("base64url");
  const passwordHash = await hashPassword(temporaryPassword);
  const userId = parseId(actor.sub);
  const family = await prisma.$transaction(async (tx) => {
    const createdFamily = await familyRepository.createFamily({
      branchId,
      createdById: user.id,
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
      newValues: createdFamily,
    }, tx);
    return createdFamily;
  });
  return { family, temporaryPassword };
};

export const getFamilyById = async (id: string, actor: AuthUser) => assertFamilyAccess(parseId(id), actor);

export const getFamilies = async (query: ListFamiliesQuery, actor: AuthUser) => {
  const user = await getStaffActor(actor);
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const branchId = user.role === UserRole.BRANCH_MANAGER ? user.branchId ?? undefined : query.branchId ? parseId(query.branchId) : undefined;
  if (user.role === UserRole.BRANCH_MANAGER && !branchId) throw new Error("Branch manager is not assigned to a branch");
  if (user.role === UserRole.BRANCH_MANAGER && query.branchId && parseId(query.branchId) !== branchId) throw new Error("Branch is outside your access");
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
  const user = actor.principalType === PrincipalType.USER ? await getStaffActor(actor) : undefined;
  await assertFamilyAccess(familyId, actor, true);
  const payload = updateFamilySchema.parse(data);
  if (payload.branchId) {
    const branchId = parseId(payload.branchId);
    if (!(await branchService.findBranchById(branchId.toString()))) throw new Error("Branch not found");
    if (user?.role === UserRole.BRANCH_MANAGER && user.branchId !== branchId) throw new Error("Branch is outside your access");
  }
  if (payload.primaryPhone) {
    const existing = await familyRepository.findFamilyByPhone(payload.primaryPhone);
    if (existing && existing.id !== familyId) throw new Error("Family with this primary phone already exists");
  }
  if (payload.emergencyPhone) {
    const existing = await familyRepository.findFamilyByEmergencyPhone(payload.emergencyPhone);
    if (existing && existing.id !== familyId) throw new Error("Family with this emergency phone already exists");
  }
  const { originalAddress, currentAddress, password, branchId, ...fields } = payload;
  const passwordHash = password ? await hashPassword(password) : undefined;
  const userId = parseId(actor.sub);
  return prisma.$transaction(async (tx) => {
    const oldFamily = await familyRepository.findFamilyWithEverything(familyId, tx);
    if (!oldFamily) throw new Error("Family not found");
    await familyRepository.updateFamilyAggregate(familyId, {
      ...(Object.keys(fields).length || passwordHash || branchId ? { family: { ...fields, ...(passwordHash && { passwordHash }), ...(branchId && { branchId: parseId(branchId) }) } } : {}),
      ...(originalAddress || currentAddress ? { addresses: { ...(originalAddress && { originalAddress }), ...(currentAddress && { currentAddress }) } } : {}),
    }, tx);
    const updatedFamily = await familyRepository.findFamilyById(familyId, tx);
    if (!updatedFamily) throw new Error("Family not found");
    await recordAudit({
      userId,
      principalType: actor.principalType,
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.FAMILY,
      entityId: parseId(familyId.toString()),
      oldValues: oldFamily,
      newValues: updatedFamily
    }, tx);
    return updatedFamily;
  });
};

export const verifyFamily = async (familyId: string, verifiedById: string, actor: AuthUser) => {
  const family = await assertFamilyAccess(parseId(familyId), actor, true);
  const user = await getStaffActor(actor);
  if (user.role !== UserRole.ADMIN && user.role !== UserRole.BRANCH_MANAGER) throw new Error("Forbidden");
  if (family.status === FamilyStatus.VERIFIED) throw new Error("Family is already verified");
  if (family.status === FamilyStatus.REJECTED) throw new Error("Rejected family cannot be verified");
  const userId = parseId(actor.sub);
  return prisma.$transaction(async (tx) => {
    const oldFamily = await familyRepository.findFamilyById(family.id, tx);
    if (!oldFamily) throw new Error("Family not found");
    if (oldFamily.status === FamilyStatus.VERIFIED) throw new Error("Family is already verified");
    if (oldFamily.status === FamilyStatus.REJECTED) throw new Error("Rejected family cannot be verified");
    const verifiedFamily = await familyRepository.verifyFamily(family.id, parseId(verifiedById), tx);
    await recordAudit({
      userId,
      principalType: actor.principalType,
      action: AuditAction.VERIFY,
      entityType: AuditEntityType.FAMILY,
      entityId: parseId(verifiedFamily.id.toString()),
      oldValues: { status: oldFamily.status },
      newValues: { status: verifiedFamily.status },
    }, tx);
    return verifiedFamily;
  });
};

export const rejectFamily = async (familyId: string, verifiedById: string, actor: AuthUser) => {
  const family = await assertFamilyAccess(parseId(familyId), actor, true);
  const user = await getStaffActor(actor);
  if (user.role !== UserRole.ADMIN && user.role !== UserRole.BRANCH_MANAGER) throw new Error("Forbidden");
  const userId = parseId(actor.sub);
  return prisma.$transaction(async (tx) => {
    const oldFamily = await familyRepository.findFamilyById(family.id, tx);
    if (!oldFamily) throw new Error("Family not found");
    if (oldFamily.status === FamilyStatus.VERIFIED) throw new Error("Verified family cannot be rejected");
    const rejectedFamily = await familyRepository.rejectFamily(family.id, parseId(verifiedById), tx);
    await recordAudit({
      userId,
      principalType: actor.principalType,
      action: AuditAction.REJECT,
      entityType: AuditEntityType.FAMILY,
      entityId: parseId(rejectedFamily.id.toString()),
      oldValues: { status: oldFamily.status },
      newValues: { status: rejectedFamily.status },
    }, tx);
    return rejectedFamily;
  });
};

export const softDeleteFamily = async (familyId: string, actor: AuthUser) => {
  const user = await getStaffActor(actor);
  if (user.role !== UserRole.ADMIN) throw new Error("Forbidden");
  const id = parseId(familyId);
  const userId = parseId(actor.sub);
  return prisma.$transaction(async (tx) => {
    const family = await familyRepository.findFamilyById(id, tx);
    if (!family) throw new Error("Family not found");
    const deletedFamily = await familyRepository.softDeleteFamily(family.id, tx);
    await recordAudit({
      userId,
      principalType: actor.principalType,
      action: AuditAction.DELETE,
      entityType: AuditEntityType.FAMILY,
      entityId: parseId(deletedFamily.id.toString()),
      oldValues: { deletedAt: family.deletedAt?.toISOString() ?? null },
      newValues: { deletedAt: deletedFamily.deletedAt?.toISOString() ?? null },
    }, tx);
    return deletedFamily;
  });
};
