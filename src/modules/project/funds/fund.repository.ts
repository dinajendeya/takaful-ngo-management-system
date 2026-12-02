import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { ProjectFundFilters } from "./fund.types.js";

const includeRelations = {
  project: { select: { id: true, name: true, status: true } },
  _count: { select: { expenses: true, donations: true, transactions: true } },
};

export const findById = async (
  id: bigint,
  tx: Prisma.TransactionClient | typeof prisma = prisma,
) =>
  tx.projectFund.findUnique({
    where: { id },
    include: {
      project: true,
      expenses: { include: { createdBy: true }, orderBy: { createdAt: "desc" } },
      donations: { include: { donor: true }, orderBy: { createdAt: "desc" } },
      transactions: { orderBy: { createdAt: "desc" } },
    },
  });

export const findMany = async (
  filters: ProjectFundFilters,
  page: number,
  limit: number,
) => {
  const where: Prisma.ProjectFundWhereInput = {
    ...(filters.projectId && { projectId: filters.projectId }),
    ...(filters.currency && { currency: filters.currency }),
  };

  const [data, total] = await Promise.all([
    prisma.projectFund.findMany({
      where,
      include: includeRelations,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { updatedAt: "desc" },
    }),
    prisma.projectFund.count({ where }),
  ]);

  return { data, total };
};

export const updateBalance = async (
  id: bigint,
  data: { Received?: number; Spent?: number; balance: number },
  tx: Prisma.TransactionClient | typeof prisma = prisma,
) => {
  return tx.projectFund.update({
    where: { id },
    data: {
      ...(data.Received !== undefined && { totalReceived: { increment: data.Received } }),
      ...(data.Spent !== undefined && { totalSpent: { increment: data.Spent } }),
      balance: { increment: data.balance },
    },
  });
};