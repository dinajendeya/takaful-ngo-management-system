import { parseId } from "../../../common/utils/parseId.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { PrincipalType, type AuthUser } from "../../../common/types/auth-user.js";
import { AuditAction, AuditEntityType, FamilyRequestStatus, UserRole } from "../../../generated/prisma/enums.js";
import { prisma } from "../../../lib/prisma.js";
import { Relationship } from "../../../generated/prisma/enums.js";
import * as userService from "../../auth/users/user.service.js";
import * as familyMemberService from "../family-members/family-member.service.js";
import * as familyService from "../families/family.service.js";
import * as familyRequestRepository from "./family-request.repository.js";
import { cancelFamilyRequestSchema, rejectFamilyRequestSchema, updatingFamilyRequestSchema } from "./family-request.schema.js";
import type { CancelFamilyRequestDto, FamilyRequestApprovalData, FamilyRequestChanges, RejectFamilyRequestDto, UpdatingFamilyRequestDto } from "./family-request.types.js";
import { buildUpdateFamilyChanges, createBeforeSnapshot, createUpdateSnapshot, serializeSnapshot, toFamilyRequestSnapshot } from "./family-request.mapper.js";
import { buildPaginationMeta, getPagination } from "../../../common/utils/pagination.js";
import type { ListFamilyRequestsQuery } from "./family-request.types.js";

const ensureReviewer = async (reviewerId: string) => {
  const reviewer = await userService.findUserById(reviewerId);
  if (!reviewer || !reviewer.isActive || (reviewer.role !== UserRole.ADMIN && reviewer.role !== UserRole.BRANCH_MANAGER)) throw new Error("Only admin or branch manager users can review requests");
  return reviewer;
};

const ensureBranchAccess = (reviewer: { role: UserRole; branchId: bigint | null }, branchId: bigint) => {
  if (reviewer.role === UserRole.BRANCH_MANAGER && reviewer.branchId !== branchId) throw new Error("Family is outside your branch");
};

export const createUpdateRequest = async (data: UpdatingFamilyRequestDto, actor: AuthUser) => {
  if (actor.principalType !== PrincipalType.FAMILY) throw new Error("Forbidden");
  const payload = updatingFamilyRequestSchema.parse(data);
  const id = parseId(actor.sub);
  const family = await familyService.getFamilyForRequest(id.toString());
  if (!family) throw new Error("Family not found");
  if (await familyRequestRepository.findPendingRequestByFamilyId(id)) throw new Error("A pending update request already exists for this family");

  // Validate unique phone numbers before preserving the request snapshot.
  if (payload.family?.primaryPhone) {
    const existing = await familyService.findFamilyByPrimaryPhone(payload.family.primaryPhone);
    if (existing && existing.id !== id) throw new Error("Family with this primary phone already exists");
  }
  if (payload.family?.emergencyPhone) {
    const existing = await familyService.findFamilyByEmergencyPhone(payload.family.emergencyPhone);
    if (existing && existing.id !== id) throw new Error("Family with this emergency phone already exists");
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
      newValues: request,
    }, tx);
    return request;
  });
};

type FamilyRequestRecord = NonNullable<Awaited<ReturnType<typeof familyRequestRepository.findFamilyRequestById>>>;

const prepareApprovalData = async (
  request: FamilyRequestRecord,
  reviewer: NonNullable<Awaited<ReturnType<typeof userService.findUserById>>>,
): Promise<FamilyRequestApprovalData> => {
  const snapshot = toFamilyRequestSnapshot(request.afterData);
  const updateFamilyId = request.familyId;
  if (!updateFamilyId) throw new Error("Update request is missing its family");
  if (!(await familyService.getFamilyForRequest(updateFamilyId.toString()))) throw new Error("Family no longer exists");
  const storedChanges = snapshot.changes;
  if (!storedChanges) throw new Error("Update request is missing its changes");
  const familyData = storedChanges.family ?? {};
  const validatedChanges = updatingFamilyRequestSchema.parse({
    title: request.title,
    ...(Object.keys(familyData).length > 0 && { family: familyData }),
    ...(storedChanges.assessment && { assessment: storedChanges.assessment }),
    membersToCreate: storedChanges.membersToCreate,
    membersToUpdate: storedChanges.membersToUpdate,
    membersToDelete: storedChanges.membersToDelete,
  });
  const changes: FamilyRequestChanges = validatedChanges;
  const family = await familyService.getFamilyForRequest(updateFamilyId.toString());
  if (!family) throw new Error("Family no longer exists");
  if (changes.membersToDelete.some((memberId) =>
    family.members.some((member) => member.id.toString() === memberId && member.relationship === Relationship.HEAD)
  )) {
    throw new Error("Family head cannot be deleted");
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
    if (!branch) throw new Error("Update request branch no longer exists");
    if (reviewer.role === UserRole.BRANCH_MANAGER && reviewer.branchId !== branchId) throw new Error("Branch is outside your access");
  }

  // Recheck unique phone numbers immediately before applying the request.
  if (changes.family?.primaryPhone) {
    const existing = await familyService.findFamilyByPrimaryPhone(changes.family.primaryPhone);
    if (existing && existing.id !== updateFamilyId) throw new Error("Family with this primary phone already exists");
  }
  if (changes.family?.emergencyPhone) {
    const existing = await familyService.findFamilyByEmergencyPhone(changes.family.emergencyPhone);
    if (existing && existing.id !== updateFamilyId) throw new Error("Family with this emergency phone already exists");
  }

  const { originalAddress, currentAddress, ...fields } = changes.family ?? {};
  return {
    familyId: updateFamilyId,
    reviewerId: reviewer.id,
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

export const approveRequest = async (requestId: string, reviewerId: string) => {
  const reviewer = await ensureReviewer(reviewerId);
  const request = await familyRequestRepository.findFamilyRequestById(parseId(requestId));
  if (!request) throw new Error("Family request not found");
  if (request.status !== FamilyRequestStatus.PENDING) throw new Error("Only pending requests can be approved");
  ensureBranchAccess(reviewer, request.family.branchId);
  const approvalData = await prepareApprovalData(request, reviewer);
  return prisma.$transaction(async (tx) => {
    const result = await familyRequestRepository.approveFamilyRequest(request.id, approvalData, tx);
    if ("error" in result) {
      if (result.error === "family_not_found") throw new Error("Family no longer exists");
      if (result.error === "member_not_found") throw new Error("Family member not found in this family");
      throw new Error("Request is no longer pending");
    }
    if (!result.request) throw new Error("Family request not found");
    const approvedRequest = result.request;
    await recordAudit({
      userId: parseId(reviewer.id.toString()),
      principalType: PrincipalType.USER,
      action: AuditAction.APPROVE,
      entityType: AuditEntityType.FAMILY_REQUEST,
      entityId: parseId(approvedRequest.id.toString()),
      oldValues: { status: request.status },
      newValues: { status: approvedRequest.status },
    }, tx);
    return approvedRequest;
  });
};

export const rejectRequest = async (requestId: string, reviewerId: string, data: RejectFamilyRequestDto) => {
  const reviewer = await ensureReviewer(reviewerId);
  const payload = rejectFamilyRequestSchema.parse(data);
  const id = parseId(requestId);
  return prisma.$transaction(async (tx) => {
    const oldRequest = await familyRequestRepository.findFamilyRequestById(id, tx);
    if (!oldRequest) throw new Error("Family request not found");
    ensureBranchAccess(reviewer, oldRequest.family.branchId);
    const result = await familyRequestRepository.rejectPendingFamilyRequest(
      id,
      reviewer.id,
      payload.rejectionReason,
      tx,
    );
    if (result.count !== 1) throw new Error("Request not found or is no longer pending");
    const rejectedRequest = await familyRequestRepository.findFamilyRequestById(id, tx);
    if (!rejectedRequest) throw new Error("Family request not found");
    await recordAudit({
      userId: parseId(reviewer.id.toString()),
      principalType: PrincipalType.USER,
      action: AuditAction.REJECT,
      entityType: AuditEntityType.FAMILY_REQUEST,
      entityId: parseId(rejectedRequest.id.toString()),
      oldValues: { status: oldRequest.status },
      newValues: { status: rejectedRequest.status },
    }, tx);
    return rejectedRequest;
  });
};

export const cancelRequest = async (requestId: string, actor: AuthUser, data: CancelFamilyRequestDto) => {
  if (actor.principalType !== PrincipalType.FAMILY) throw new Error("Forbidden");
  const payload = cancelFamilyRequestSchema.parse(data);
  const id = parseId(requestId);
  const familyId = parseId(actor.sub);
  return prisma.$transaction(async (tx) => {
    const oldRequest = await familyRequestRepository.findFamilyRequestById(id, tx);
    if (
      !oldRequest ||
      oldRequest.familyId !== familyId ||
      oldRequest.status !== FamilyRequestStatus.PENDING
    ) {
      throw new Error("Only pending requests can be cancelled");
    }
    const result = await familyRequestRepository.cancelPendingFamilyRequest(
      id,
      familyId,
      payload.reason,
      tx,
    );
    if (result.count !== 1) throw new Error("Only pending requests can be cancelled");
    const cancelledRequest = await familyRequestRepository.findFamilyRequestById(id, tx);
    if (!cancelledRequest) throw new Error("Family request not found");
    await recordAudit({
      userId: familyId,
      principalType: actor.principalType,
      action: AuditAction.CANCEL,
      entityType: AuditEntityType.FAMILY_REQUEST,
      entityId: parseId(cancelledRequest.id.toString()),
      oldValues: { status: oldRequest.status },
      newValues: { status: cancelledRequest.status },
    }, tx);
    return cancelledRequest;
  });
};

export const getRequestById = async (requestId: string, actor: AuthUser) => {
  const request = await familyRequestRepository.findFamilyRequestById(parseId(requestId));
  if (!request) throw new Error("Family request not found");
  if (actor.principalType === PrincipalType.FAMILY && request.familyId !== parseId(actor.sub)) throw new Error("Family request not found");
  if (actor.principalType === PrincipalType.USER) {
    const user = await userService.findUserById(actor.sub);
    if (!user || !user.isActive) throw new Error("Forbidden");
    if (user.role === UserRole.BRANCH_MANAGER && user.branchId !== request.family.branchId) throw new Error("Family request not found");
    if (user.role !== UserRole.ADMIN && user.role !== UserRole.BRANCH_MANAGER) throw new Error("Forbidden");
  } else if (actor.principalType !== PrincipalType.FAMILY) throw new Error("Forbidden");
  return request;
};

export const listMyRequests = async (actor: AuthUser, query: ListFamilyRequestsQuery) => {
  if (actor.principalType !== PrincipalType.FAMILY) throw new Error("Forbidden");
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
  const reviewer = await ensureReviewer(actor.sub);
  const branchId = reviewer.role === UserRole.BRANCH_MANAGER ? reviewer.branchId : undefined;
  if (reviewer.role === UserRole.BRANCH_MANAGER && !branchId) throw new Error("Branch manager is not assigned to a branch");
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const filters = { ...(status && { status }), ...(branchId && { branchId }) };
  const [data, total] = await Promise.all([
    familyRequestRepository.findManyFamilyRequests(filters, skip, take),
    familyRequestRepository.countFamilyRequests(filters),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};
