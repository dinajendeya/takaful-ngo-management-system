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

const forbidden = () => Object.assign(new Error("Forbidden"), { status: 403 });

const requireRole = (actor: AuthUser, ...roles: UserRole[]) => {
  if (!actor.role || !roles.includes(actor.role)) throw forbidden();
};

const readRoles = [
  UserRole.ADMIN,
  UserRole.INVENTORY_MANAGER,
  UserRole.BRANCH_MANAGER,
  UserRole.DISTRIBUTOR,
  UserRole.PROJECT_MANAGER,
];

const writeRoles = [UserRole.ADMIN, UserRole.INVENTORY_MANAGER];

const inventoryBranchScope = (actor: AuthUser) => {
  if (actor.role !== UserRole.BRANCH_MANAGER) return undefined;
  if (!actor.branchId) throw forbidden();
  return parseId(actor.branchId);
};

const authorizeProjectAccess = async (projectId: bigint, actor: AuthUser) => {
  const project = await parcelAidRepository.findProject(projectId);
  if (!project) throw new Error("Project not found");
  if (
    actor.role === UserRole.PROJECT_MANAGER
    && project.projectManagerId?.toString() !== actor.sub
  ) {
    throw forbidden();
  }
};

export const create = async (
  projectIdValue: string,
  data: CreateParcelAidDto,
  actor: AuthUser,
) => {
  requireRole(actor, ...writeRoles);
  const projectId = parseId(projectIdValue);
  const parcelTemplateId = parseId(data.parcelTemplateId);
  return parcelAidRepository.withTransaction(async (tx) => {
    await parcelAidRepository.lockProjectForAidMutation(projectId, tx);
    const project = await parcelAidRepository.findProject(projectId, tx);
    if (!project) throw new Error("Project not found");
    if (project.status === ProjectStatus.CANCELLED || project.status === ProjectStatus.COMPLETED) {
      throw new Error("Parcel aids cannot be added to a completed or cancelled project");
    }
    if (!(await parcelAidRepository.findParcelTemplate(parcelTemplateId, tx))) {
      throw new Error("Parcel template not found");
    }
    if (await parcelAidRepository.findAidByProjectTemplate(projectId, parcelTemplateId, tx)) {
      throw new Error("This parcel template already has an aid target for the project");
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
      entityType: AuditEntityType.PROJECT_PARCEL,
      entityId: aid.id,
      newValues: aid,
    }, tx);
    return aid;
  });
};

export const listByProject = async (projectIdValue: string, actor: AuthUser) => {
  requireRole(actor, ...readRoles);
  const projectId = parseId(projectIdValue);
  await authorizeProjectAccess(projectId, actor);
  return parcelAidRepository.findProjectParcelsWithInventoryStock(projectId);
};

export const getAidById = async (
  projectIdValue: string,
  aidIdValue: string,
  actor: AuthUser,
) => {
  requireRole(actor, ...readRoles);
  const projectId = parseId(projectIdValue);
  const aidId = parseId(aidIdValue);
  await authorizeProjectAccess(projectId, actor);
  const aid = await parcelAidRepository.findAidByIdWithInventoryStock(projectId, aidId);
  if (!aid) throw new Error("Project parcel aid not found");
  return aid;
};

export const update = async (
  projectIdValue: string,
  aidIdValue: string,
  data: UpdateParcelAidDto,
  actor: AuthUser,
) => {
  requireRole(actor, ...writeRoles);
  const projectId = parseId(projectIdValue);
  const aidId = parseId(aidIdValue);
  const parcelTemplateId = data.parcelTemplateId === undefined
    ? undefined
    : parseId(data.parcelTemplateId);

  return parcelAidRepository.withTransaction(async (tx) => {
    await parcelAidRepository.lockAid(aidId, tx);
    const oldProject = await parcelAidRepository.findProject(projectId, tx);
    if (!oldProject) throw new Error("Project not found");
    const oldAid = await parcelAidRepository.findAidById(projectId, aidId, tx);
    if (!oldAid) throw new Error("Project parcel aid not found");
    if (oldAid.status === ProjectParcelStatus.CANCELLED) {
      throw new Error("Cancelled parcel aid cannot be updated");
    }
    if (
      parcelTemplateId !== undefined
      && parcelTemplateId !== oldAid.parcelTemplateId
      && !(await parcelAidRepository.findParcelTemplate(parcelTemplateId, tx))
    ) {
      throw new Error("Parcel template not found");
    }

    const aid = await parcelAidRepository.updateAid(projectId, aidId, {
      ...(parcelTemplateId !== undefined && { parcelTemplateId }),
      ...(data.targetQuantity !== undefined && { targetQuantity: data.targetQuantity }),
    }, tx);
    const updatedProject = await parcelAidRepository.findProject(projectId, tx);
    if (!updatedProject) throw new Error("Project not found after parcel aid update");
    await parcelAidRepository.recordParcelAidAudit({
      userId: parseId(actor.sub),
      principalType: actor.principalType,
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.PROJECT_PARCEL,
      entityId: aidId,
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
  requireRole(actor, ...writeRoles);
  const projectId = parseId(projectIdValue);
  const aidId = parseId(aidIdValue);
  return parcelAidRepository.withTransaction(async (tx) => {
    const oldProject = await parcelAidRepository.findProject(projectId, tx);
    if (!oldProject) throw new Error("Project not found");
    const oldAid = await parcelAidRepository.findAidById(projectId, aidId, tx);
    if (!oldAid) throw new Error("Project parcel aid not found");
    const aid = await parcelAidRepository.cancelAid(projectId, aidId, tx);
    if (!aid) throw new Error("Project parcel aid not found after cancellation");
    const updatedProject = await parcelAidRepository.findProject(projectId, tx);
    if (!updatedProject) throw new Error("Project not found after parcel aid cancellation");
    await parcelAidRepository.recordParcelAidAudit({
      userId: parseId(actor.sub),
      principalType: actor.principalType,
      action: AuditAction.CANCEL,
      entityType: AuditEntityType.PROJECT_PARCEL,
      entityId: aidId,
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
  requireRole(actor, ...readRoles);
  const projectId = parseId(projectIdValue);
  const parcelTemplateId = parseId(parcelTemplateIdValue);
  await authorizeProjectAccess(projectId, actor);
  const parcel = await parcelAidRepository.findParcelWithInventoryStock(
    projectId,
    parcelTemplateId,
    inventoryBranchScope(actor),
  );
  if (!parcel) throw new Error("Project parcel not found");
  return parcel;
};

export const getProjectParcels = async (projectIdValue: string, actor: AuthUser) => {
  requireRole(actor, ...readRoles);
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
  requireRole(actor, ...writeRoles);
  const projectId = parseId(projectIdValue);
  const parcelTemplateId = parseId(parcelTemplateIdValue);
  const oldParcel = await parcelAidRepository.findParcel(projectId, parcelTemplateId);
  if (!oldParcel) throw new Error("Project parcel not found");
  return parcelAidRepository.withTransaction(async (tx) => {
    const updatedProject = await parcelAidRepository.cancelTarget(projectId, parcelTemplateId, tx);
    await parcelAidRepository.recordParcelAidAudit({
      userId: parseId(actor.sub),
      principalType: actor.principalType,
      action: AuditAction.CANCEL,
      entityType: AuditEntityType.PROJECT_PARCEL,
      entityId: oldParcel.id,
      oldValues: { status: oldParcel.status },
      newValues: { status: "CANCELLED" },
    }, tx);
    return updatedProject;
  });
};

