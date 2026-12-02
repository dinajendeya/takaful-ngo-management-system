import { prisma } from "../../lib/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";

type DbClient = Prisma.TransactionClient | typeof prisma;
type BranchFilters = {
  search?: string;
  governorate?: Prisma.BranchWhereInput["governorate"];
  isActive?: boolean;
};

type CreateBranchData = {
  name: string;
  governorate: Prisma.BranchCreateInput["governorate"];
  address?: string | undefined;
  phone?: string | undefined;
};

type UpdateBranchData = {
  name?: string | undefined;
  governorate?: Prisma.BranchCreateInput["governorate"] | undefined;
  address?: string | undefined;
  phone?: string | undefined;
};

const branchDetails = {
  users: {
    select: {
      id: true,
      branchId: true,
      fullName: true,
      email: true,
      role: true,
      phone: true,
      isActive: true,
      mustChangePassword: true,
      lastLoginAt: true,
      createdAt: true,
      updatedAt: true,
    },
  },
  families: {
    select: {
      id: true,
      publicId: true,
      branchId: true,
      primaryPhone: true,
      emergencyPhone: true,
      originalAddress: {
        select: {
          id: true,
          governorate: true,
          city: true,
          neighborhood: true,
          street: true,
          nearbyLandmark: true,
          additionalDetails: true,
        },
      },
      currentAddress: {
        select: {
          id: true,
          governorate: true,
          city: true,
          neighborhood: true,
          street: true,
          nearbyLandmark: true,
          additionalDetails: true,
        },
      },
      status: true,
      createdById: true,
      verifiedById: true,
      verifiedAt: true,
      createdAt: true,
      deletedAt: true,
      members: true,
      assessment: true,
      requests: true,
      receivedParcels: true,
    },
  },
  inventories: {
    select: {
      id: true,
      name: true,
      branchId: true,
      location: true,
      isActive: true,
      createdAt: true,
      updatedAt: true,
      createdById: true,
      inventoryItems: {
        select: {
          inventoryId: true,
          itemId: true,
          quantity: true,
          lowStockThreshold: true,
          updatedAt: true,
          notes: true,
          item: {
            select: {
              id: true,
              categoryId: true,
              name: true,
              unit: true,
              description: true,
              deletedAt: true,
            },
          },
        },
      },
      inventoryParcels: {
        select: {
          inventoryId: true,
          parcelTemplateId: true,
          quantity: true,
          updatedAt: true,
          parcelTemplate: {
            select: {
              id: true,
              name: true,
              description: true,
              createdAt: true,
              status: true,
              createdById: true,
            },
          },
        },
      },
    },
  },
  distributions: {
    select: {
      id: true,
      branchId: true,
      projectId: true,
      distributedById: true,
      distributedAt: true,
      notes: true,
      project: {
        select: {
          id: true,
          name: true,
          description: true,
          startDate: true,
          endDate: true,
          status: true,
          createdById: true,
          createdAt: true,
        },
      },
      distributedBy: {
        select: {
          id: true,
          fullName: true,
          email: true,
          role: true,
          phone: true,
        },
      },
      receivedParcels: true,
    },
  },
} satisfies Prisma.BranchInclude;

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

export const findManyWithDetails = async (
  filters: BranchFilters,
  skip: number,
  take: number,
) =>
  prisma.branch.findMany({
    where: buildWhere(filters),
    include: branchDetails,
    orderBy: { createdAt: "desc" },
    skip,
    take,
  });

export const findByIdWithDetails = async (id: bigint) =>
  prisma.branch.findUnique({ where: { id }, include: branchDetails });

export const findById = async (id: bigint, tx: DbClient = prisma) =>
  tx.branch.findUnique({ where: { id } });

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

