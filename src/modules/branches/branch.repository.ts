import { prisma } from "../../lib/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type {BranchFilters, CreateBranchData, UpdateBranchData} from "./branch.types.js"
import type { DbClient } from "../../common/types/db-client.type.js";

export const create = async (data: CreateBranchData, tx: DbClient = prisma) =>
  tx.branch.create({
    data: {
      name: data.name,
      governorate: data.governorate,
      ...(data.address && { address: data.address }),
      ...(data.phone && { phone: data.phone }),
    },
  });

const buildWhere = (filters: BranchFilters): Prisma.BranchWhereInput => ({
  ...(filters.search !== undefined && { name: { contains: filters.search, mode: "insensitive" } }),
  ...(filters.governorate !== undefined && { governorate: filters.governorate }),
  ...(filters.isActive !== undefined && { isActive: filters.isActive }),
});

export const findMany = async (
  filters: BranchFilters,
  skip: number,
  take: number,
  tx: DbClient = prisma,
) =>
  tx.branch.findMany({
    where: buildWhere(filters),
    orderBy: { createdAt: "desc" },
    skip,
    take,
  });

export const count = async (filters: BranchFilters, tx: DbClient = prisma) =>
  tx.branch.count({ where: buildWhere(filters) });

export const findById = async (id: bigint, tx: DbClient = prisma) =>
  tx.branch.findUnique({ where: { id } });

export const getStatistics = async (branchId: bigint) => {
  const [totalUsers, totalFamilies, totalInventories, totalMonetaryDistributions, totalParcelDistributions] =
    await Promise.all([
      prisma.user.count({ where: { branchId } }),
      prisma.family.count({ where: { branchId, deletedAt: null } }),
      prisma.inventory.count({ where: { branchId, isActive: true } }),
      prisma.distribution.count({
        where: { branchId, receivedMonetaries: { some: {} } },
      }),
      prisma.distribution.count({
        where: { branchId, receivedParcels: { some: {} } },
      }),
    ]);

  return {
    totalUsers,
    totalFamilies,
    totalInventories,
    totalMonetaryDistributions,
    totalParcelDistributions,
  };
};

export const findByName = async (name: string, tx: DbClient = prisma) =>
  tx.branch.findUnique({ where: { name } });

export const update = async (id: bigint, data: UpdateBranchData, tx: DbClient = prisma) =>
  tx.branch.update({
    where: { id },
    data: {
      ...(data.name && { name: data.name }),
      ...(data.governorate && { governorate: data.governorate }),
      ...(data.address && { address: data.address }),
      ...(data.phone && { phone: data.phone }),
    },
  });

export const activate = async (id: bigint, tx: DbClient = prisma) =>
  tx.branch.update({
    where: { id },
    data: { isActive: true },
  });

export const deactivate = async (id: bigint, tx: DbClient = prisma) =>
  tx.branch.update({
    where: { id },
    data: { isActive: false },
  });

