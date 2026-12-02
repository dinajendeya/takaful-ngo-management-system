import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { CreateDistributionData, DistributionFilters } from "./distribution.types.js";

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
        create: data.parcelTemplateIds.map((parcelTemplateId) => ({
          familyId: data.familyId,
          parcelTemplateId,
        })),
      },
    },
    include: includeRelations,
  });

export const findMany = async (filters: DistributionFilters, skip: number, take: number) =>
  prisma.distribution.findMany({
    where: {
      ...(filters.branchId !== undefined && { branchId: filters.branchId }),
      ...(filters.projectId !== undefined && { projectId: filters.projectId }),
    },
    include: includeRelations,
    skip,
    take,
    orderBy: { distributedAt: "desc" },
  });

export const count = async (filters: DistributionFilters) =>
  prisma.distribution.count({
    where: {
      ...(filters.branchId !== undefined && { branchId: filters.branchId }),
      ...(filters.projectId !== undefined && { projectId: filters.projectId }),
    },
  });

export const findById = async (id: bigint) =>
  prisma.distribution.findUnique({
    where: { id },
    include: includeRelations,
  });