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
      allocation: {
        include: {
          projectParcel: { include: { parcelTemplate: { select: { id: true, name: true } } } },
          inventory: { select: { id: true, name: true, branchId: true } },
        },
      },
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
        create: data.projectParcelAllocationIds.map((projectParcelAllocationId) => ({
          familyId: data.familyId,
          projectParcelAllocationId,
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