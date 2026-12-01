import { parseId } from "../../../common/utils/parseId.js";
import * as distributionRepository from "./distribution.repository.js";
import * as projectRepository from "../projects/project.repository.js";
import * as familyService from "../../family/family/family.service.js";
import type { CreateDistributionDto, CreateDistributionData } from "./distribution.types.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { AuditAction, AuditEntityType, ProjectStatus, ProjectParcelStatus, UserRole } from "../../../generated/prisma/enums.js";
import { prisma } from "../../../lib/prisma.js";
import { recordAudit } from "../../../common/utils/audit.js";

export const create = async (data: CreateDistributionDto, requestUser: AuthUser) =>
  prisma.$transaction(async (tx) => {
    const familyId = parseId(data.familyId);
    const projectId = parseId(data.projectId);
    const parcelTemplateIds = data.parcelTemplateIds.map(parseId);
    if (new Set(parcelTemplateIds.map((id) => id.toString())).size !== parcelTemplateIds.length) {
      throw new Error("Duplicate parcel templates are not allowed");
    }

    const family = await familyService.getFamilyForDistribution(familyId.toString());
    if (!family) throw new Error("Family not found");

    if (requestUser.role === UserRole.BRANCH_MANAGER || requestUser.role === UserRole.DISTRIBUTOR) {
      if (!requestUser.branchId || family.branchId.toString() !== requestUser.branchId) {
        throw new Error("You can only distribute aid to families within your own branch");
      }
    }

    const project = await tx.project.findUnique({ where: { id: projectId }, select: { id: true, status: true } });
    if (!project) throw new Error("Project not found");
    if (project.status !== ProjectStatus.ACTIVE) throw new Error("Only active projects can distribute parcels");

    const oldProjectParcels = await tx.projectParcel.findMany({
      where: { projectId, parcelTemplateId: { in: parcelTemplateIds } },
      select: {
        parcelTemplateId: true,
        availableQuantity: true,
        beneficiariesCount: true,
        targetQuantity: true,
        status: true,
      },
    });

    for (const parcelTemplateId of parcelTemplateIds) {
      const projectParcel = await tx.projectParcel.findUnique({
        where: { projectId_parcelTemplateId: { projectId, parcelTemplateId } },
      });
      if (!projectParcel) throw new Error("This parcel is not part of the selected project");
      if (projectParcel.status !== ProjectParcelStatus.ACTIVE) throw new Error("A selected parcel is not active");
      if (projectParcel.availableQuantity <= 0) throw new Error("No available parcels left for this project");

      const existingReceipt = await tx.familyReceivedParcel.findFirst({
        where: { familyId, parcelTemplateId, distribution: { projectId } },
        select: { id: true },
      });
      if (existingReceipt) throw new Error("This family has already received a selected parcel for this project");
    }

    const createData: CreateDistributionData = {
      familyId,
      branchId: family.branchId,
      projectId,
      parcelTemplateIds,
      distributedById: parseId(requestUser.sub),
      ...(data.notes !== undefined && { notes: data.notes }),
    };
    const distribution = await distributionRepository.create(createData, tx);

    for (const parcelTemplateId of parcelTemplateIds) {
      const updated = await tx.projectParcel.update({
        where: { projectId_parcelTemplateId: { projectId, parcelTemplateId } },
        data: {
          availableQuantity: { decrement: 1 },
          beneficiariesCount: { increment: 1 },
        },
      });
      await tx.projectParcel.update({
        where: { projectId_parcelTemplateId: { projectId, parcelTemplateId } },
        data: {
          status: updated.beneficiariesCount >= updated.targetQuantity
            ? ProjectParcelStatus.COMPLETED
            : updated.availableQuantity === 0
              ? ProjectParcelStatus.PAUSED
              : ProjectParcelStatus.ACTIVE,
        },
      });
    }

    const parcels = await tx.projectParcel.findMany({
      where: { projectId },
      select: { status: true },
    });
    const projectStatus = projectRepository.evaluateProjectStatus(parcels.map((parcel) => parcel.status));
    await tx.project.update({ where: { id: projectId }, data: { status: projectStatus } });

    const newProjectParcels = await tx.projectParcel.findMany({
      where: { projectId, parcelTemplateId: { in: parcelTemplateIds } },
      select: {
        parcelTemplateId: true,
        availableQuantity: true,
        beneficiariesCount: true,
        targetQuantity: true,
        status: true,
      },
    });
    await recordAudit({
      userId: parseId(requestUser.sub),
      action: AuditAction.DISTRIBUTE,
      entityType: AuditEntityType.DISTRIBUTION,
      entityId: parseId(distribution.id.toString()),
      oldValues: {
        projectStatus: project.status,
        parcels: oldProjectParcels.map((parcel) => ({
          parcelTemplateId: parcel.parcelTemplateId.toString(),
          availableQuantity: parcel.availableQuantity,
          beneficiariesCount: parcel.beneficiariesCount,
          targetQuantity: parcel.targetQuantity,
          status: parcel.status,
        })),
      },
      newValues: {
        familyId: createData.familyId.toString(),
        projectId: createData.projectId.toString(),
        parcelTemplateIds: data.parcelTemplateIds,
        projectStatus,
        parcels: newProjectParcels.map((parcel) => ({
          parcelTemplateId: parcel.parcelTemplateId.toString(),
          availableQuantity: parcel.availableQuantity,
          beneficiariesCount: parcel.beneficiariesCount,
          targetQuantity: parcel.targetQuantity,
          status: parcel.status,
        })),
      },
    }, tx);

    return distribution;
  });

export const list = async (requestUser: AuthUser) => {
  const branchFilter = (requestUser.role === UserRole.BRANCH_MANAGER || requestUser.role === UserRole.DISTRIBUTOR) && requestUser.branchId
    ? parseId(requestUser.branchId)
    : undefined;
  return distributionRepository.findMany(branchFilter);
};

export const getById = async (id: string, requestUser: AuthUser) => {
  const distribution = await distributionRepository.findById(parseId(id));
  if (!distribution) throw new Error("Distribution record not found");
  if ((requestUser.role === UserRole.BRANCH_MANAGER || requestUser.role === UserRole.DISTRIBUTOR) && distribution.branchId.toString() !== requestUser.branchId) {
    throw new Error("Unauthorized to view this distribution");
  }
  return distribution;
};
