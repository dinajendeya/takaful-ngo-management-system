import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { CreateDistributionData, DistributionFilters } from "./distribution.types.js";
import { FinancialTransactionType } from "../../../generated/prisma/enums.js";

type DbClient = Prisma.TransactionClient | typeof prisma;

const includeRelations = {
  branch: { select: { id: true, name: true } },
  project: {
    select: {
      id: true,
      name: true,
      projectManagerId: true,
      projectManager: { select: { id: true, fullName: true } },
    },
  },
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
  receivedMonetaries: {
    include: {
      family: { select: { id: true, publicId: true, primaryPhone: true } },
      projectMonetaryAid: {
        include: {
          project: { select: { id: true, name: true } },
          projectFund: {
            include: {
              financialAccount: true,
              financialTransactions: {
                where: { transactionType: FinancialTransactionType.PROJECT_EXPENSE },
                include: { projectExpense: true },
              },
            },
          },
        },
      },
      projectExpense: { include: { financialTransaction: true } },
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
      ...(data.projectParcelAllocationIds && {
        receivedParcels: {
          create: data.projectParcelAllocationIds.map((projectParcelAllocationId) => ({
            familyId: data.familyId,
            projectParcelAllocationId,
          })),
        },
      }),
      ...(data.projectMonetaryAidIds && {
        receivedMonetaries: {
          create: data.projectMonetaryAidIds.map((projectMonetaryAidId) => ({
          familyId: data.familyId,
            projectMonetaryAidId,
          })),
        },
      }),
    },
    include: includeRelations,
  });

const buildWhere = (filters: DistributionFilters): Prisma.DistributionWhereInput => ({
  ...(filters.branchId !== undefined && { branchId: filters.branchId }),
  ...(filters.distributedById !== undefined && { distributedById: filters.distributedById }),
  ...(filters.projectId !== undefined && { projectId: filters.projectId }),
  ...(filters.projectManagerId !== undefined && {
    project: { projectManagerId: filters.projectManagerId },
  }),
  ...(filters.monetaryOnly && { receivedMonetaries: { some: {} } }),
  ...(filters.inventoryOnly && { receivedParcels: { some: {} } }),
});

export const findMany = async (filters: DistributionFilters, skip: number, take: number) =>
  prisma.distribution.findMany({
    where: buildWhere(filters),
    include: includeRelations,
    skip,
    take,
    orderBy: { distributedAt: "desc" },
  });

export const count = async (filters: DistributionFilters) =>
  prisma.distribution.count({ where: buildWhere(filters) });

export const findById = async (id: bigint, tx: DbClient = prisma) =>
  tx.distribution.findUnique({
    where: { id },
    include: includeRelations,
  });