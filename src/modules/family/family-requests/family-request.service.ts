import { parseId } from "../../../common/utils/parseId.js";
import { AppError } from "../../../common/utils/AppError.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { PrincipalType, type AuthUser } from "../../../common/types/auth-user.js";
import { AuditAction, AuditEntityType, FamilyRequestStatus, UserRole } from "../../../generated/prisma/enums.js";
import { prisma } from "../../../lib/prisma.js";
import { Relationship } from "../../../generated/prisma/enums.js";
import * as familyMemberService from "../family-members/family-member.service.js";
import * as familyService from "../families/family.service.js";
import * as familyRequestRepository from "./family-request.repository.js";
import type { CancelFamilyRequestDto, FamilyRequestApprovalData, FamilyRequestChanges, RejectFamilyRequestDto, UpdatingFamilyRequestDto } from "./family-request.types.js";
import { buildUpdateFamilyChanges, createBeforeSnapshot, createUpdateSnapshot, serializeSnapshot, toFamilyRequestSnapshot } from "./family-request.mapper.js";
import { buildPaginationMeta, getPagination } from "../../../common/utils/pagination.js";
import type { ListFamilyRequestsQuery } from "./family-request.types.js";

const ensureBranchAccess = (reviewer: AuthUser, branchId: bigint) => {
  if (
    reviewer.role === UserRole.BRANCH_MANAGER
    && (!reviewer.branchId || parseId(reviewer.branchId) !== branchId)
  ) {
    throw new AppError("Forbidden", 403);
  }
};

export const createUpdateRequest = async (data: UpdatingFamilyRequestDto, actor: AuthUser) => {
  const payload = data;
  const id = parseId(actor.sub);
  const family = await familyService.getFamilyForRequest(id.toString());
  if (!family) throw new AppError("Family not found", 404);
  if (await familyRequestRepository.findPendingRequestByFamilyId(id)) {
    throw new AppError("A pending update request already exists for this family", 409);
  }

  // Validate unique phone numbers before preserving the request snapshot.
  if (payload.family?.primaryPhone) {
    const existing = await familyService.findFamilyByPrimaryPhone(payload.family.primaryPhone);
    if (existing && existing.id !== id) {
      throw new AppError("Family with this primary phone already exists", 409);
    }
  }
  if (payload.family?.emergencyPhone) {
    const existing = await familyService.findFamilyByEmergencyPhone(payload.family.emergencyPhone);
    if (existing && existing.id !== id) {
      throw new AppError("Family with this emergency phone already exists", 409);
    }
  }

  const before = createBeforeSnapshot(family);
  await familyMemberService.validateMemberChanges({ familyId: id, existingMembers: family.members, membersToCreate: payload.membersToCreate, membersToUpdate: payload.membersToUpdate, membersToDelete: payload.membersToDelete });
  const familyChanges = await buildUpdateFamilyChanges(payload.family);
  const after = createUpdateSnapshot(before, payload, familyChanges);
  return prisma.$transaction(async (tx) => {
    const request = await familyRequestRepository.createFamilyRequest({
      familyId: id,
      title: payload.title,
      beforeData: serializeSnapshot(before),
      afterData: serializeSnapshot(after),
      ...(payload.justification !== undefined && { justification: payload.justification }),
    }, tx);
    await recordAudit({
      userId: id,
      principalType: actor.principalType,
      action: AuditAction.CREATE,
      entityType: AuditEntityType.FAMILY_REQUEST,
      entityId: parseId(request.id.toString()),
      branchId: family.branchId,
      newValues: request,
    }, tx);
    return request;
  });
};

type FamilyRequestRecord = NonNullable<Awaited<ReturnType<typeof familyRequestRepository.findFamilyRequestById>>>;

const prepareApprovalData = async (
  request: FamilyRequestRecord,
  reviewer: AuthUser,
): Promise<FamilyRequestApprovalData> => {
  const snapshot = toFamilyRequestSnapshot(request.afterData);
  const updateFamilyId = request.familyId;
  if (!updateFamilyId) throw new AppError("Update request is missing its family", 500);
  if (!(await familyService.getFamilyForRequest(updateFamilyId.toString()))) {
    throw new AppError("Family no longer exists", 404);
  }
  const storedChanges = snapshot.changes;
  if (!storedChanges) throw new AppError("Update request is missing its changes", 500);
  const changes: FamilyRequestChanges = storedChanges;
  const family = await familyService.getFamilyForRequest(updateFamilyId.toString());
  if (!family) throw new AppError("Family no longer exists", 404);
  if (changes.membersToDelete.some((memberId) =>
    family.members.some((member) => member.id.toString() === memberId && member.relationship === Relationship.HEAD)
  )) {
    throw new AppError("Family head cannot be deleted", 400);
  }
  await familyMemberService.validateMemberChanges({
    familyId: updateFamilyId,
    existingMembers: family.members,
    membersToCreate: changes.membersToCreate,
    membersToUpdate: changes.membersToUpdate,
    membersToDelete: changes.membersToDelete,
  });
  if (changes.family?.branchId) {
    const branchId = parseId(changes.family.branchId);
    const branch = await familyService.findBranchById(branchId.toString());
    if (!branch) throw new AppError("Update request branch no longer exists", 404);
    ensureBranchAccess(reviewer, branchId);
  }

  // Recheck unique phone numbers immediately before applying the request.
  if (changes.family?.primaryPhone) {
    const existing = await familyService.findFamilyByPrimaryPhone(changes.family.primaryPhone);
    if (existing && existing.id !== updateFamilyId) {
      throw new AppError("Family with this primary phone already exists", 409);
    }
  }
  if (changes.family?.emergencyPhone) {
    const existing = await familyService.findFamilyByEmergencyPhone(changes.family.emergencyPhone);
    if (existing && existing.id !== updateFamilyId) {
      throw new AppError("Family with this emergency phone already exists", 409);
    }
  }

  const { originalAddress, currentAddress, ...fields } = changes.family ?? {};
  return {
    familyId: updateFamilyId,
    reviewerId: parseId(reviewer.sub),
    family: {
      ...(fields.primaryPhone !== undefined || fields.emergencyPhone !== undefined || fields.branchId !== undefined
        ? { family: { ...(fields.primaryPhone !== undefined && { primaryPhone: fields.primaryPhone }), ...(fields.emergencyPhone !== undefined && { emergencyPhone: fields.emergencyPhone }), ...(fields.branchId !== undefined && { branchId: parseId(fields.branchId) }) } }
        : {}),
      ...(originalAddress || currentAddress ? { addresses: { ...(originalAddress && { originalAddress }), ...(currentAddress && { currentAddress }) } } : {}),
      ...(changes.assessment && { assessment: changes.assessment }),
    },
    members: {
      create: changes.membersToCreate,
      update: changes.membersToUpdate,
      delete: changes.membersToDelete,
    },
  };
};

export const approveRequest = async (requestId: string, reviewer: AuthUser) => {
  const request = await familyRequestRepository.findFamilyRequestById(parseId(requestId));
  if (!request) throw new AppError("Family request not found", 404);
  if (request.status !== FamilyRequestStatus.PENDING) {
    throw new AppError("Only pending requests can be approved", 400);
  }
  ensureBranchAccess(reviewer, request.family.branchId);
  const approvalData = await prepareApprovalData(request, reviewer);
  return prisma.$transaction(async (tx) => {
    const result = await familyRequestRepository.approveFamilyRequest(request.id, approvalData, tx);
    if ("error" in result) {
      if (result.error === "family_not_found") throw new AppError("Family no longer exists", 404);
      if (result.error === "member_not_found") {
        throw new AppError("Family member not found in this family", 404);
      }
      throw new AppError("Request is no longer pending", 400);
    }
    if (!result.request) throw new AppError("Family request could not be retrieved after approval", 500);
    const approvedRequest = result.request;
    await recordAudit({
      userId: parseId(reviewer.sub),
      principalType: PrincipalType.USER,
      action: AuditAction.APPROVE,
      entityType: AuditEntityType.FAMILY_REQUEST,
      entityId: parseId(approvedRequest.id.toString()),
      branchId: approvedRequest.family.branchId,
      oldValues: { status: request.status },
      newValues: { status: approvedRequest.status },
    }, tx);
    return approvedRequest;
  });
};

export const rejectRequest = async (requestId: string, reviewer: AuthUser, data: RejectFamilyRequestDto) => {
  const payload = data;
  const id = parseId(requestId);
  return prisma.$transaction(async (tx) => {
    const oldRequest = await familyRequestRepository.findFamilyRequestById(id, tx);
    if (!oldRequest) throw new AppError("Family request not found", 404);
    ensureBranchAccess(reviewer, oldRequest.family.branchId);
    const result = await familyRequestRepository.rejectPendingFamilyRequest(
      id,
      parseId(reviewer.sub),
      payload.rejectionReason,
      tx,
    );
    if (result.count !== 1) throw new AppError("Request is no longer pending", 400);
    const rejectedRequest = await familyRequestRepository.findFamilyRequestById(id, tx);
    if (!rejectedRequest) throw new AppError("Family request could not be retrieved after rejection", 500);
    await recordAudit({
      userId: parseId(reviewer.sub),
      principalType: PrincipalType.USER,
      action: AuditAction.REJECT,
      entityType: AuditEntityType.FAMILY_REQUEST,
      entityId: parseId(rejectedRequest.id.toString()),
      branchId: rejectedRequest.family.branchId,
      oldValues: { status: oldRequest.status },
      newValues: { status: rejectedRequest.status },
    }, tx);
    return rejectedRequest;
  });
};

export const cancelRequest = async (requestId: string, actor: AuthUser, data: CancelFamilyRequestDto) => {
  const payload = data;
  const id = parseId(requestId);
  const familyId = parseId(actor.sub);
  return prisma.$transaction(async (tx) => {
    const oldRequest = await familyRequestRepository.findFamilyRequestById(id, tx);
    if (!oldRequest) throw new AppError("Family request not found", 404);
    if (oldRequest.familyId !== familyId) throw new AppError("Forbidden", 403);
    if (oldRequest.status !== FamilyRequestStatus.PENDING) {
      throw new AppError("Only pending requests can be cancelled", 400);
    }
    const result = await familyRequestRepository.cancelPendingFamilyRequest(
      id,
      familyId,
      payload.reason,
      tx,
    );
    if (result.count !== 1) throw new AppError("Only pending requests can be cancelled", 400);
    const cancelledRequest = await familyRequestRepository.findFamilyRequestById(id, tx);
    if (!cancelledRequest) throw new AppError("Family request not found", 404);
    await recordAudit({
      userId: familyId,
      principalType: actor.principalType,
      action: AuditAction.CANCEL,
      entityType: AuditEntityType.FAMILY_REQUEST,
      entityId: parseId(cancelledRequest.id.toString()),
      branchId: cancelledRequest.family.branchId,
      oldValues: { status: oldRequest.status },
      newValues: { status: cancelledRequest.status },
    }, tx);
    return cancelledRequest;
  });
};

export const getRequestById = async (requestId: string, actor: AuthUser) => {
  const request = await familyRequestRepository.findFamilyRequestById(parseId(requestId));
  if (!request) throw new AppError("Family request not found", 404);
  if (actor.principalType === PrincipalType.FAMILY && request.familyId !== parseId(actor.sub)) {
    throw new AppError("Forbidden", 403);
  }
  ensureBranchAccess(actor, request.family.branchId);
  return request;
};

export const listMyRequests = async (actor: AuthUser, query: ListFamilyRequestsQuery) => {
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const filters = { familyId: parseId(actor.sub) };
  const [data, total] = await Promise.all([
    familyRequestRepository.findManyFamilyRequests(filters, skip, take),
    familyRequestRepository.countFamilyRequests(filters),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

export const listRequests = async (
  actor: AuthUser,
  status: FamilyRequestStatus | undefined,
  query: ListFamilyRequestsQuery,
) => {
  const branchId = actor.role === UserRole.BRANCH_MANAGER
    ? actor.branchId ? parseId(actor.branchId) : undefined
    : undefined;
  if (actor.role === UserRole.BRANCH_MANAGER && !branchId) {
    throw new AppError("Forbidden", 403);
  }
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const filters = { ...(status && { status }), ...(branchId && { branchId }) };
  const [data, total] = await Promise.all([
    familyRequestRepository.findManyFamilyRequests(filters, skip, take),
    familyRequestRepository.countFamilyRequests(filters),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};
