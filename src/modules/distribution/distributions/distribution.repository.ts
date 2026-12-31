import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import { FinancialTransactionType } from "../../../generated/prisma/enums.js";
import { recordAudit } from "../../../common/utils/audit.js";
import type { CreateDistributionData } from "./distribution.types.js";

import type { DbClient } from "../../../common/types/db-client.type.js";

const includeRelations = (familyId?: bigint) => ({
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
    ...(familyId !== undefined && { where: { familyId } }),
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
    ...(familyId !== undefined && { where: { familyId } }),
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
      projectExpense: {
        include: {
          financialTransaction: {
            include: {
              projectFund: { include: { financialAccount: true } },
              sourceAccount: true,
            },
          },
        },
      },
    },
  },
  inventoryTransactions: {
    include: {
      sourceInventory: { select: { id: true, name: true, branchId: true } },
      parcels: { include: { parcelTemplate: { select: { id: true, name: true } } } },
    },
  },
});

export const withTransaction = <T>(work: (tx: Prisma.TransactionClient) => Promise<T>) =>
  prisma.$transaction(work);

export const create = async (data: CreateDistributionData, tx: DbClient = prisma) =>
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
    include: includeRelations(),
  });

export const findMany = async (
  where: Prisma.DistributionWhereInput,
  skip: number,
  take: number,
  familyId?: bigint,
) =>
  prisma.distribution.findMany({
    where,
    include: includeRelations(familyId),
    skip,
    take,
    orderBy: { distributedAt: "desc" },
  });

export const count = async (where: Prisma.DistributionWhereInput) =>
  prisma.distribution.count({ where });

export const findById = async (
  id: bigint,
  where: Prisma.DistributionWhereInput = {},
  tx: DbClient = prisma,
  familyId?: bigint,
) =>
  tx.distribution.findFirst({
    where: { id, AND: [where] },
    include: includeRelations(familyId),
  });

export const exists = async (id: bigint) =>
  (await prisma.distribution.findUnique({ where: { id }, select: { id: true } })) !== null;

export const recordDistributionAudit = async (
  data: Parameters<typeof recordAudit>[0],
  tx: Prisma.TransactionClient,
) => recordAudit(data, tx);

