import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { CreateExpenseDto, ExpenseFilters } from "./expense.type.js";

import type { DbClient } from "../../../common/types/db-client.type.js";

const includeRelations = {
  financialAccount: true,
  createdBy: { select: { id: true, fullName: true } },
  financialTransaction: true,
} satisfies Prisma.ExpenseInclude;

const buildWhere = (filters: ExpenseFilters): Prisma.ExpenseWhereInput => ({
  ...(filters.category !== undefined && { category: filters.category }),
  ...(filters.financialAccountId !== undefined && {
    financialAccountId: filters.financialAccountId,
  }),
  ...(filters.createdById !== undefined && { createdById: filters.createdById }),
  ...(filters.currency !== undefined && {
    financialAccount: { is: { currency: filters.currency } },
  }),
  ...((filters.after !== undefined || filters.before !== undefined) && {
    createdAt: {
      ...(filters.after !== undefined && { gte: filters.after }),
      ...(filters.before !== undefined && { lte: filters.before }),
    },
  }),
});

export const withTransaction = <T>(work: (tx: Prisma.TransactionClient) => Promise<T>) =>
  prisma.$transaction(work);

export const create = async (
  data: Omit<CreateExpenseDto, "financialAccountId"> & {
    createdById: bigint;
    financialAccountId: bigint;
  },
  tx: DbClient = prisma,
) =>
  tx.expense.create({
    data: {
      category: data.category,
      amount: data.amount,
      financialAccountId: data.financialAccountId,
      createdById: data.createdById,
      ...(data.description !== undefined && { description: data.description }),
    },
    include: includeRelations,
  });

export const findMany = async (
  filters: ExpenseFilters,
  sortBy: "createdAt" | "amount",
  sortOrder: "asc" | "desc",
  skip: number,
  take: number,
) =>
  prisma.expense.findMany({
    where: buildWhere(filters),
    include: includeRelations,
    orderBy: [{ [sortBy]: sortOrder }, { id: "desc" }],
    skip,
    take,
  });

export const count = async (filters: ExpenseFilters) =>
  prisma.expense.count({ where: buildWhere(filters) });

export const findById = async (id: bigint, tx: DbClient = prisma) =>
  tx.expense.findUnique({ where: { id }, include: includeRelations });
