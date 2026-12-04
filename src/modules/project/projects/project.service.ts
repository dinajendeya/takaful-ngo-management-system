import { parseId } from "../../../common/utils/parseId.js";
import * as projectRepository from "./project.repository.js";
import * as templateRepository from "../../parcels/parcel.repository.js";
import * as userRepository from "../../auth/users/user.repository.js";
import type { CreateProjectDto, ListProjectsQuery, UpdateProjectDto } from "./project.types.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { AuditAction, AuditEntityType, UserRole } from "../../../generated/prisma/enums.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { prisma } from "../../../lib/prisma.js";
import { getPagination, buildPaginationMeta } from "../../../common/utils/pagination.js";

const validateParcels = async (parcels: { parcelTemplateId: string }[]) => {
  for (const p of parcels) {
    if (!(await templateRepository.findById(parseId(p.parcelTemplateId)))) {
      throw new Error(`Parcel Template with ID ${p.parcelTemplateId} not found`);
    }
  }
};

export const create = async (data: CreateProjectDto, requestUser: AuthUser) => {
  await validateParcels(data.parcels);
  const projectManagerId = data.projectManagerId === undefined || data.projectManagerId === null
    ? data.projectManagerId
    : parseId(data.projectManagerId);
  if (
    projectManagerId !== undefined
    && projectManagerId !== null
  ) {
    const projectManager = await userRepository.findById(projectManagerId, UserRole.PROJECT_MANAGER);
    if (!projectManager || !projectManager.isActive) {
      throw new Error("Assigned project manager not found or inactive");
    }
  }

  return prisma.$transaction(async (tx) => {
    const createdProject = await projectRepository.create({
      name: data.name,
      ...(data.description !== undefined && { description: data.description }),
      startDate: data.startDate,
      ...(data.endDate !== undefined && { endDate: data.endDate }),
      ...(projectManagerId !== undefined && { projectManagerId }),
      createdById: parseId(requestUser.sub),
      parcels: data.parcels.map((p) => ({
        parcelTemplateId: parseId(p.parcelTemplateId),
        targetQuantity: p.targetQuantity,
        availableQuantity: p.targetQuantity,
      })),
    }, tx);
    await recordAudit({
      userId: parseId(requestUser.sub),
      principalType: requestUser.principalType,
      action: AuditAction.CREATE,
      entityType: AuditEntityType.PROJECT,
      entityId: parseId(createdProject.id.toString()),
      newValues: createdProject
    }, tx);
    return createdProject;
  });
};

export const list = async (query: ListProjectsQuery) => {
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const filters = {
    ...(query.search && { search: query.search }),
    ...(query.status && { status: query.status }),
  };
  const [data, total] = await Promise.all([
    projectRepository.findMany(filters, skip, take),
    projectRepository.count(filters),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

export const getById = async (id: string) => {
  const project = await projectRepository.findById(parseId(id));
  if (!project) throw new Error("Project not found");
  return project;
};

export const update = async (id: string, data: UpdateProjectDto, requestUser: AuthUser) => {
  const projectId = parseId(id);
  const oldProject = await projectRepository.findById(projectId);
  if (!oldProject) {
    throw new Error("Project not found");
  }

  if (data.parcels) {
    await validateParcels(data.parcels);
  }
  const projectManagerId = data.projectManagerId === undefined || data.projectManagerId === null
    ? data.projectManagerId
    : parseId(data.projectManagerId);
  if ( projectManagerId !== undefined && projectManagerId !== null) {
    const projectManager = await userRepository.findById(projectManagerId, UserRole.PROJECT_MANAGER);
    if (!projectManager || !projectManager.isActive) {
      throw new Error("Assigned project manager not found or inactive");
    }
  }

  return prisma.$transaction(async (tx) => {
    const updatedProject = await projectRepository.update(projectId, {
      ...(data.name !== undefined && { name: data.name }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.startDate !== undefined && { startDate: data.startDate }),
      ...(data.endDate !== undefined && { endDate: data.endDate }),
      ...(data.status !== undefined && { status: data.status }),
      ...(projectManagerId !== undefined && { projectManagerId }),
      ...(data.parcels && {
        parcels: data.parcels.map((p) => ({
          parcelTemplateId: parseId(p.parcelTemplateId),
          targetQuantity: p.targetQuantity,
          availableQuantity: 0,
        })),
      }),
    }, tx);
    await recordAudit({
      userId: parseId(requestUser.sub),
      principalType: requestUser.principalType,
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.PROJECT,
      entityId: projectId,
      oldValues: oldProject,
      newValues: updatedProject
    }, tx);
    return updatedProject;
  });
};

export const cancel = async (id: string, requestUser: AuthUser) => {
  const projectId = parseId(id);
  const oldProject = await projectRepository.findById(projectId);
  if (!oldProject) throw new Error("Project not found");
  return prisma.$transaction(async (tx) => {
    const cancelledProject = await projectRepository.cancelProject(projectId, tx);
    await recordAudit({
      userId: parseId(requestUser.sub),
      principalType: requestUser.principalType,
      action: AuditAction.CANCEL,
      entityType: AuditEntityType.PROJECT,
      entityId: projectId,
      oldValues: { status: oldProject.status },
      newValues: { status: cancelledProject.status },
    }, tx);
    return cancelledProject;
  });
};

export const getParcel = async (projectId: string, parcelTemplateId: string, actor: AuthUser) => {
  const id = parseId(projectId);
  const templateId = parseId(parcelTemplateId);
  const project = await projectRepository.findById(id);
  if (!project) throw new Error("Project not found");
  if (actor.role === UserRole.PROJECT_MANAGER && project.projectManagerId?.toString() !== actor.sub) {
    return null;
  }
  if (actor.role === UserRole.BRANCH_MANAGER && actor.branchId) {
    if (!(await projectRepository.hasBranchDistribution(id, parseId(actor.branchId)))) {
      throw new Error("Project parcel is outside your branch");
    }
  }
  const parcel = await projectRepository.findParcel(id, templateId);
  if (!parcel) throw new Error("Project parcel not found");
  return parcel;
};
export const cancelParcel = async (projectId: string, parcelTemplateId: string, requestUser: AuthUser) => {
  const id = parseId(projectId);
  const templateId = parseId(parcelTemplateId);
  const oldParcel = await projectRepository.findParcel(id, templateId);
  if (!oldParcel) throw new Error("Project parcel not found");
  return prisma.$transaction(async (tx) => {
    const updatedProject = await projectRepository.cancelParcel(id, templateId, tx);
    await recordAudit({
      userId: parseId(requestUser.sub),
      principalType: requestUser.principalType,
      action: AuditAction.CANCEL,
      entityType: AuditEntityType.PROJECT_PARCEL,
      entityId: id,
      oldValues: {
        status: oldParcel.status,
      },
      newValues: {
        status: "CANCELLED",
      },
    }, tx);
    return updatedProject;
  });
};