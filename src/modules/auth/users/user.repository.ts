import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { UserRole } from "../../../generated/prisma/enums.js";
import type { UserFilters } from "./user.types.js";

const userSelect = {
  id: true,
  branchId: true,
  fullName: true,
  email: true,
  role: true,
  phone: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
  avatarUrl: true,
  branch: { select: { id: true, name: true, governorate: true, address: true, phone: true } },
} as const;

type DbClient = Prisma.TransactionClient | typeof prisma;

type CreateUserData = {
  fullName: string;
  email: string;
  passwordHash: string;
  role: Prisma.UserCreateInput["role"];
  branchId?: bigint;
  phone?: string;
};

export const findById = async (
  id: bigint,
  role?: UserRole,
  tx: DbClient = prisma,
) =>
  tx.user.findUnique({
    where: { id, ...(role !== undefined && { role }) },
    select: userSelect,
  });

export const findByEmail = async (email: string) =>
  prisma.user.findUnique({ where: { email }, select: { id: true } });

const buildWhere = (filters: UserFilters): Prisma.UserWhereInput => ({
  ...(filters.search && {
    OR: [
      { fullName: { contains: filters.search } },
      { email: { contains: filters.search } },
      { phone: { contains: filters.search } },
    ],
  }),
});

export const findMany = async (filters: UserFilters, skip: number, take: number) =>
  prisma.user.findMany({
    where: buildWhere(filters),
    select: userSelect,
    skip,
    take,
    orderBy: { createdAt: "desc" },
  });

export const count = async (filters: UserFilters) =>
  prisma.user.count({ where: buildWhere(filters) });

export const create = async (data: CreateUserData, tx: DbClient = prisma) =>
  tx.user.create({
    data: {
      fullName: data.fullName,
      email: data.email,
      passwordHash: data.passwordHash,
      role: data.role,
      mustChangePassword: true,
      ...(data.branchId !== undefined && { branchId: data.branchId }),
      ...(data.phone !== undefined && { phone: data.phone }),
    },
    select: userSelect,
  });

export const updateProfile = async (
  id: bigint,
  data: Prisma.UserUncheckedUpdateInput,
  tx: DbClient = prisma,
) => tx.user.update({ where: { id }, data, select: userSelect });

export const activate = async (id: bigint, tx: DbClient = prisma) =>
  tx.user.update({ where: { id }, data: { isActive: true }, select: userSelect });

export const deactivate = async (id: bigint, tx: DbClient = prisma) =>
  tx.user.update({
    where: { id },
    data: { isActive: false, refreshToken: null },
    select: userSelect,
  });

export const updateAvatar = (
  id: bigint,
  avatarUrl: string,
  tx: Prisma.TransactionClient,
) =>
  tx.user.update({
    where: { id },
    data: { avatarUrl },
  });
