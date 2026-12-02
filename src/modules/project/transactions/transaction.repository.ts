import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { ProjectTransactionFilters } from "./transaction.types.js";

const includeRelations = {
  project: { select: { id: true, name: true, status: true } },
  _count: { select: { expenses: true, donations: true, financialTransactions: true } },
};

export const findById = async (
  id: bigint,
  tx: Prisma.TransactionClient | typeof prisma = prisma,
) =>
  tx.projectTransaction.findUnique({
    where: { id },
    include: {
      project: true,
      expenses: { include: { createdBy: true }, orderBy: { createdAt: "desc" } },
      donations: { include: { donor: true }, orderBy: { createdAt: "desc" } },
      financialTransactions: { orderBy: { createdAt: "desc" } },
    },
  });

const buildWhere = (filters: ProjectTransactionFilters): Prisma.ProjectTransactionWhereInput => ({
  ...(filters.projectId && { projectId: filters.projectId }),
  ...(filters.currency && { currency: filters.currency }),
});

export const findMany = async (filters: ProjectTransactionFilters, skip: number, take: number) =>
  prisma.projectTransaction.findMany({
    where: buildWhere(filters),
    include: includeRelations,
    skip,
    take,
    orderBy: { updatedAt: "desc" },
  });

export const count = async (filters: ProjectTransactionFilters) =>
  prisma.projectTransaction.count({ where: buildWhere(filters) });

export const updateBalance = async (
  id: bigint,
  data: { Received?: number; Spent?: number; balance: number },
  tx: Prisma.TransactionClient | typeof prisma = prisma,
) => {
  return tx.projectTransaction.update({
    where: { id },
    data: {
      ...(data.Received !== undefined && { totalReceived: { increment: data.Received } }),
      ...(data.Spent !== undefined && { totalSpent: { increment: data.Spent } }),
      balance: { increment: data.balance },
    },
  });
};