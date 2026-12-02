import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { CreateProjectExpenseData, ProjectExpenseFilters } from "./expense.types.js";

const includeRelations = {
  projectTransaction: { include: { project: true } },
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

const buildWhere = (filters: ProjectExpenseFilters): Prisma.ProjectExpenseWhereInput => ({
  ...(filters.projectTransactionId && { projectTransactionId: filters.projectTransactionId }),
  ...(filters.category && { category: filters.category }),
});

export const findMany = async (filters: ProjectExpenseFilters, skip: number, take: number) =>
  prisma.projectExpense.findMany({
    where: buildWhere(filters),
    include: includeRelations,
    skip,
    take,
    orderBy: { createdAt: "desc" },
  });

export const count = async (filters: ProjectExpenseFilters) =>
  prisma.projectExpense.count({ where: buildWhere(filters) });

export const findById = async (id: bigint) =>
  prisma.projectExpense.findUnique({
    where: { id },
    include: includeRelations,
  });