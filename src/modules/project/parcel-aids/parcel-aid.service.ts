import { parseId } from "../../../common/utils/parseId.js";
import {
  AuditAction,
  AuditEntityType,
  ProjectParcelStatus,
  ProjectStatus,
  UserRole,
} from "../../../generated/prisma/enums.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import * as parcelAidRepository from "./parcel-aid.repository.js";
import type { CreateParcelAidDto, UpdateParcelAidDto } from "./parcel-aid.types.js";
import { AppError } from "../../../common/utils/AppError.js";

const inventoryBranchScope = (actor: AuthUser) => {
  if (actor.role !== UserRole.BRANCH_MANAGER) return undefined;
  if (!actor.branchId) throw new AppError("Forbidden", 403);
  return parseId(actor.branchId);
};

const authorizeProjectAccess = async (projectId: bigint, actor: AuthUser) => {
  const project = await parcelAidRepository.findProject(projectId);
  if (!project) throw new AppError("Project not found", 404);
  if (
    actor.role === UserRole.PROJECT_MANAGER
    && project.projectManagerId?.toString() !== actor.sub
  ) {
    throw new AppError("Forbidden", 403);
  }
};

export const create = async (
  projectIdValue: string,
  data: CreateParcelAidDto,
  actor: AuthUser,
) => {
  const projectId = parseId(projectIdValue);
  const parcelTemplateId = parseId(data.parcelTemplateId);
  return parcelAidRepository.withTransaction(async (tx) => {
    await parcelAidRepository.lockProjectForAidMutation(projectId, tx);
    const project = await parcelAidRepository.findProject(projectId, tx);
    if (!project) throw new AppError("Project not found", 404);
    if (project.status !== ProjectStatus.ACTIVE) {
      throw new AppError("Only active projects can have parcel aids created", 400);
    }
    if (!(await parcelAidRepository.findParcelTemplate(parcelTemplateId, tx))) {
      throw new AppError("Parcel template not found", 404);
    }
    if (await parcelAidRepository.findAidByProjectTemplate(projectId, parcelTemplateId, tx)) {
      throw new AppError("This parcel template already has an aid target for the project", 409);
    }

    const aid = await parcelAidRepository.createAid(
      projectId,
      parcelTemplateId,
      data.targetQuantity,
      tx,
    );
    await parcelAidRepository.recordParcelAidAudit({
      userId: parseId(actor.sub),
      principalType: actor.principalType,
      action: AuditAction.CREATE,
      entityType: AuditEntityType.PROJECT_PARCEL_AID,
      entityId: aid.id,
      projectId,
      newValues: aid,
    }, tx);
    return aid;
  });
};

export const listByProject = async (projectIdValue: string, actor: AuthUser) => {
  const projectId = parseId(projectIdValue);
  await authorizeProjectAccess(projectId, actor);
  return parcelAidRepository.findProjectParcelsWithInventoryStock(
    projectId,
    inventoryBranchScope(actor),
  );
};

export const getAidById = async (
  projectIdValue: string,
  aidIdValue: string,
  actor: AuthUser,
) => {
  const projectId = parseId(projectIdValue);
  const aidId = parseId(aidIdValue);
  await authorizeProjectAccess(projectId, actor);
  const aid = await parcelAidRepository.findAidByIdWithInventoryStock(
    projectId,
    aidId,
    inventoryBranchScope(actor),
  );
  if (!aid) throw new AppError("Project parcel aid not found", 404);
  return aid;
};

export const update = async (
  projectIdValue: string,
  aidIdValue: string,
  data: UpdateParcelAidDto,
  actor: AuthUser,
) => {
  const projectId = parseId(projectIdValue);
  const aidId = parseId(aidIdValue);
  const parcelTemplateId = data.parcelTemplateId === undefined
    ? undefined
    : parseId(data.parcelTemplateId);

  return parcelAidRepository.withTransaction(async (tx) => {
    await parcelAidRepository.lockAid(aidId, tx);
    const oldProject = await parcelAidRepository.findProject(projectId, tx);
    if (!oldProject) throw new AppError("Project not found", 404);
    const oldAid = await parcelAidRepository.findAidById(projectId, aidId, tx);
    if (!oldAid) throw new AppError("Project parcel aid not found", 404);
    if (oldAid.status === ProjectParcelStatus.CANCELLED) {
      throw new AppError("Cancelled parcel aid cannot be updated", 400);
    }
    if (
      parcelTemplateId !== undefined
      && parcelTemplateId !== oldAid.parcelTemplateId
      && !(await parcelAidRepository.findParcelTemplate(parcelTemplateId, tx))
    ) {
      throw new AppError("Parcel template not found", 404);
    }

    const aid = await parcelAidRepository.updateAid(projectId, aidId, {
      ...(parcelTemplateId !== undefined && { parcelTemplateId }),
      ...(data.targetQuantity !== undefined && { targetQuantity: data.targetQuantity }),
    }, tx);
    const updatedProject = await parcelAidRepository.findProject(projectId, tx);
    if (!updatedProject) throw new AppError("Project not found after parcel aid update", 500);
    await parcelAidRepository.recordParcelAidAudit({
      userId: parseId(actor.sub),
      principalType: actor.principalType,
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.PROJECT_PARCEL_AID,
      entityId: aidId,
      projectId,
      oldValues: { projectStatus: oldProject.status, projectParcel: oldAid },
      newValues: { projectStatus: updatedProject.status, projectParcel: aid },
    }, tx);
    return aid;
  });
};

export const cancelAid = async (
  projectIdValue: string,
  aidIdValue: string,
  actor: AuthUser,
) => {
  const projectId = parseId(projectIdValue);
  const aidId = parseId(aidIdValue);
  return parcelAidRepository.withTransaction(async (tx) => {
    const oldProject = await parcelAidRepository.findProject(projectId, tx);
    if (!oldProject) throw new AppError("Project not found", 404);
    const oldAid = await parcelAidRepository.findAidById(projectId, aidId, tx);
    if (!oldAid) throw new AppError("Project parcel aid not found", 404);
    const aid = await parcelAidRepository.cancelAid(projectId, aidId, tx);
    if (!aid) throw new AppError("Project parcel aid not found after cancellation", 500);
    const updatedProject = await parcelAidRepository.findProject(projectId, tx);
    if (!updatedProject) throw new AppError("Project not found after parcel aid cancellation", 500);
    await parcelAidRepository.recordParcelAidAudit({
      userId: parseId(actor.sub),
      principalType: actor.principalType,
      action: AuditAction.CANCEL,
      entityType: AuditEntityType.PROJECT_PARCEL_AID,
      entityId: aidId,
      projectId,
      oldValues: { projectStatus: oldProject.status, projectParcel: oldAid },
      newValues: { projectStatus: updatedProject.status, projectParcel: aid },
    }, tx);
    return aid;
  });
};

export const getParcel = async (
  projectIdValue: string,
  parcelTemplateIdValue: string,
  actor: AuthUser,
) => {
  const projectId = parseId(projectIdValue);
  const parcelTemplateId = parseId(parcelTemplateIdValue);
  await authorizeProjectAccess(projectId, actor);
  const parcel = await parcelAidRepository.findParcelWithInventoryStock(
    projectId,
    parcelTemplateId,
    inventoryBranchScope(actor),
  );
  if (!parcel) throw new AppError("Project parcel not found", 404);
  return parcel;
};

export const getProjectParcels = async (projectIdValue: string, actor: AuthUser) => {
  const projectId = parseId(projectIdValue);
  await authorizeProjectAccess(projectId, actor);
  return parcelAidRepository.findProjectParcelsWithInventoryStock(
    projectId,
    inventoryBranchScope(actor),
  );
};

export const cancelParcel = async (
  projectIdValue: string,
  parcelTemplateIdValue: string,
  actor: AuthUser,
) => {
  const projectId = parseId(projectIdValue);
  const parcelTemplateId = parseId(parcelTemplateIdValue);
  const oldParcel = await parcelAidRepository.findParcel(projectId, parcelTemplateId);
  if (!oldParcel) throw new AppError("Project parcel not found", 404);
  return parcelAidRepository.withTransaction(async (tx) => {
    const updatedProject = await parcelAidRepository.cancelTarget(projectId, parcelTemplateId, tx);
    await parcelAidRepository.recordParcelAidAudit({
      userId: parseId(actor.sub),
      principalType: actor.principalType,
      action: AuditAction.CANCEL,
      entityType: AuditEntityType.PROJECT_PARCEL_AID,
      entityId: oldParcel.id,
      projectId,
      oldValues: { status: oldParcel.status },
      newValues: { status: "CANCELLED" },
    }, tx);
    return updatedProject;
  });
};

