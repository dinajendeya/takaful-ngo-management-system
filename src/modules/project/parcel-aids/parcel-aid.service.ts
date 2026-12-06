import { parseId } from "../../../common/utils/parseId.js";
import { AuditAction, AuditEntityType, UserRole } from "../../../generated/prisma/enums.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import * as parcelAidRepository from "./parcel-aid.repository.js";

const forbidden = () => Object.assign(new Error("Forbidden"), { status: 403 });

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
  if (!parcel) throw new Error("Project parcel not found");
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
  if (!oldParcel) throw new Error("Project parcel not found");
  return parcelAidRepository.withTransaction(async (tx) => {
    const updatedProject = await parcelAidRepository.cancelTarget(projectId, parcelTemplateId, tx);
    await parcelAidRepository.recordParcelAidAudit({
      userId: parseId(actor.sub),
      principalType: actor.principalType,
      action: AuditAction.CANCEL,
      entityType: AuditEntityType.PROJECT_PARCEL,
      entityId: projectId,
      oldValues: { status: oldParcel.status },
      newValues: { status: "CANCELLED" },
    }, tx);
    return updatedProject;
  });
};

