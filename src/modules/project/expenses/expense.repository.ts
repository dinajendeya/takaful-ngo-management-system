import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { CreateProjectExpenseData, ProjectExpenseFilters } from "./expense.types.js";

const includeRelations = {
  familyReceivedMonetary: {
    include: { family: true, projectMonetaryAid: true },
  },
  financialTransaction: {
    include: { projectFund: { include: { project: true, financialAccount: true } }, sourceAccount: true },
  },
  projectFund: { include: { project: true, financialAccount: true } },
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
  ...(filters.projectFundId && { projectFundId: filters.projectFundId }),
  ...(filters.volunteerId !== undefined && { volunteerId: filters.volunteerId }),
  ...(filters.projectManagerId !== undefined && {
    projectFund: { project: { projectManagerId: filters.projectManagerId } },
  }),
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

export const findById = async (
  id: bigint,
  tx: Prisma.TransactionClient | typeof prisma = prisma,
) =>
  tx.projectExpense.findUnique({
    where: { id },
    include: includeRelations,
  });