import { prisma } from "../../../lib/prisma.js";
import { Prisma, type Prisma as PrismaTypes } from "../../../generated/prisma/client.js";
import type { CreateContractData, ContractFilters } from "./contract.types.js";

type DbClient = PrismaTypes.TransactionClient | typeof prisma;

const includeRelations = {
  user: { select: { id: true, fullName: true, email: true, isActive: true } },
  createdBy: { select: { id: true, fullName: true } },
} satisfies Prisma.UserSalaryInclude;

export const withTransaction = <T>(work: (tx: PrismaTypes.TransactionClient) => Promise<T>) =>
  prisma.$transaction(work);

export const lockUser = async (userId: bigint, tx: PrismaTypes.TransactionClient) =>
  tx.$queryRaw`SELECT "id" FROM "users" WHERE "id" = ${userId} FOR UPDATE`;

export const findUserById = async (id: bigint, tx: DbClient = prisma) =>
  tx.user.findUnique({ where: { id }, select: { id: true, isActive: true } });

export const findOverlapping = async (
  userId: bigint,
  effectiveFrom: Date,
  effectiveTo: Date | null,
  tx: DbClient = prisma,
) =>
  tx.userSalary.findFirst({
    where: {
      userId,
      ...(effectiveTo !== null && { effectiveFrom: { lte: effectiveTo } }),
      OR: [{ effectiveTo: null }, { effectiveTo: { gte: effectiveFrom } }],
    },
    select: { id: true },
  });

export const create = async (
  userId: bigint,
  data: CreateContractData,
  createdById: bigint,
  tx: DbClient = prisma,
) =>
  tx.userSalary.create({
    data: {
      userId,
      baseAmount: new Prisma.Decimal(data.baseAmount),
      currency: data.currency,
      effectiveFrom: data.effectiveFrom,
      ...(data.effectiveTo !== undefined && { effectiveTo: data.effectiveTo }),
      createdById,
    },
    include: includeRelations,
  });

export const findActive = async (userId: bigint, asOf: Date, tx: DbClient = prisma) =>
  tx.userSalary.findFirst({
    where: {
      userId,
      effectiveFrom: { lte: asOf },
      OR: [{ effectiveTo: null }, { effectiveTo: { gte: asOf } }],
    },
    include: includeRelations,
    orderBy: { effectiveFrom: "desc" },
  });

export const findActiveForPeriod = async (
  start: Date,
  end: Date,
  tx: DbClient = prisma,
) =>
  tx.userSalary.findMany({
    where: {
      effectiveFrom: { lte: end },
      OR: [{ effectiveTo: null }, { effectiveTo: { gte: start } }],
    },
    select: { id: true, baseAmount: true },
    orderBy: { id: "asc" },
  });

const buildWhere = (filters: ContractFilters): Prisma.UserSalaryWhereInput => ({
  ...(filters.userId !== undefined && { userId: filters.userId }),
});

export const findMany = async (filters: ContractFilters, skip: number, take: number) =>
  prisma.userSalary.findMany({
    where: buildWhere(filters),
    include: includeRelations,
    orderBy: [{ effectiveFrom: "desc" }, { id: "desc" }],
    skip,
    take,
  });

export const count = async (filters: ContractFilters) =>
  prisma.userSalary.count({ where: buildWhere(filters) });
