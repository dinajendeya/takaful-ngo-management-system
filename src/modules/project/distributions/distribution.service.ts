import { parseId } from "../../../common/utils/parseId.js";
import * as distributionRepository from "./distribution.repository.js";
import * as projectRepository from "../projects/project.repository.js";
import * as familyService from "../../family/family/family.service.js";
import type { CreateDistributionDto, CreateDistributionData } from "./distribution.types.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import { prisma } from "../../../lib/prisma.js";
import { ProjectParcelStatus } from "../../../generated/prisma/enums.js";

export const create = async (data: CreateDistributionDto, requestUser: AuthUser) => {
  const familyId = parseId(data.familyId);
  const projectId = parseId(data.projectId);
  const parcelTemplateId = parseId(data.parcelTemplateId);

  // 1. Fetch Dependencies
  const family = await familyService.getFamilyForDistribution(familyId.toString());

  const project = await projectRepository.findById(projectId);
  if (!project) throw new Error("Project not found");

  // 2. Branch Security (Row-Level Scoping)
  if (requestUser.role === UserRole.BRANCH_MANAGER || requestUser.role === UserRole.DISTRIBUTOR) {
    if (!requestUser.branchId || family.branchId.toString() !== requestUser.branchId) {
      throw new Error("You can only distribute aid to families within your own branch");
    }
  }

  // 3. Verify the Project actually has this parcel and has stock left
  const projectParcel = await distributionRepository.findProjectParcel(projectId, parcelTemplateId);
  if (!projectParcel) throw new Error("This parcel is not part of the selected project");
  
  if (projectParcel.availableQuantity <= 0) {
    throw new Error("No available parcels left for this project");
  }

  return prisma.$transaction(async (tx) => {
    const existingReceipt = await tx.familyReceivedParcel.findFirst({
      where: { familyId, distribution: { projectId } },
      select: { id: true },
    });
    if (existingReceipt) throw new Error("This family has already received a parcel for this project");

    const stockUpdate = await tx.projectParcel.updateMany({
      where: {
        projectId,
        parcelTemplateId,
        availableQuantity: { gt: 0 },
      },
      data: {
        availableQuantity: { decrement: 1 },
        beneficiariesCount: { increment: 1 },
      },
    });
    if (stockUpdate.count !== 1) throw new Error("No available parcels left for this project");

    const newBeneficiariesCount = projectParcel.beneficiariesCount + 1;
    const remainingQuantity = projectParcel.availableQuantity - 1;
    const status = newBeneficiariesCount >= projectParcel.targetQuantity
      ? ProjectParcelStatus.COMPLETED
      : remainingQuantity > 0
        ? ProjectParcelStatus.ACTIVE
        : ProjectParcelStatus.PAUSED;

    await tx.projectParcel.update({
      where: { projectId_parcelTemplateId: { projectId, parcelTemplateId } },
      data: { status },
    });

    const createData: CreateDistributionData = {
      familyId,
      branchId: family.branchId,
      projectId,
      parcelTemplateId,
      distributedById: parseId(requestUser.sub),
      ...(data.notes !== undefined && { notes: data.notes }),
    };

    return distributionRepository.create(createData, tx);
  });
};

export const list = async (requestUser: AuthUser) => {
  // Branch Managers and Distributors only see their branch's history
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