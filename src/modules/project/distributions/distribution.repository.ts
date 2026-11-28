import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { CreateDistributionData } from "./distribution.types.js";

const includeRelations = {
  branch: { select: { id: true, name: true } },
  project: { select: { id: true, name: true } },
  distributedBy: { select: { id: true, fullName: true } },
  receivedParcels: {
    include: {
      family: { select: { id: true, publicId: true, primaryPhone: true } },
      parcelTemplate: { select: { id: true, name: true } },
    },
  },
};

export const create = async (data: CreateDistributionData, tx: Prisma.TransactionClient | typeof prisma = prisma) =>
  tx.distribution.create({
    data: {
      branchId: data.branchId,
      projectId: data.projectId,
      distributedById: data.distributedById,
      ...(data.notes !== undefined && { notes: data.notes }),
      receivedParcels: {
        create: {
          family: { connect: { id: data.familyId } },
          parcelTemplate: { connect: { id: data.parcelTemplateId } },
        },
      },
    },
    include: includeRelations,
  });

export const findMany = async (branchId?: bigint) =>
  prisma.distribution.findMany({
    where: {
      ...(branchId !== undefined && { branchId }),
    },
    include: includeRelations,
    orderBy: { distributedAt: "desc" },
  });

export const findById = async (id: bigint) =>
  prisma.distribution.findUnique({
    where: { id },
    include: includeRelations,
  });

export const findProjectParcel = async (projectId: bigint, parcelTemplateId: bigint) =>
  prisma.projectParcel.findUnique({
    where: {
      projectId_parcelTemplateId: {
        projectId,
        parcelTemplateId,
      },
    }, 
    select: {
      targetQuantity: true,
      availableQuantity: true,
      beneficiariesCount: true,
      project: { select: { id: true, name: true } },
      parcelTemplate: { select: { id: true, name: true } },
    },
  });