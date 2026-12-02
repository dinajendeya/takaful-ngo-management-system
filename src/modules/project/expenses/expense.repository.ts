import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { CreateProjectExpenseData, ProjectExpenseFilters } from "./expense.types.js";

const includeRelations = {
  projectFund: { include: { project: true } },
  createdBy: { select: { id: true, fullName: true } },
};

export const create = async (
  data: CreateProjectExpenseData,
  tx: Prisma.TransactionClient | typeof prisma = prisma,
) =>
  tx.projectExpense.create({
    data,
    include: includeRelations,
  });

export const findMany = async (
  filters: ProjectExpenseFilters,
  page: number,
  limit: number,
) => {
  const where: Prisma.ProjectExpenseWhereInput = {
    ...(filters.projectFundId && { projectFundId: filters.projectFundId }),
    ...(filters.category && { category: filters.category as any}),
  };

  const [data, total] = await Promise.all([
    prisma.projectExpense.findMany({
      where,
      include: includeRelations,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: "desc" },
    }),
    prisma.projectExpense.count({ where }),
  ]);

  return { data, total };
};

export const findById = async (id: bigint) =>
  prisma.projectExpense.findUnique({
    where: { id },
    include: includeRelations,
  });