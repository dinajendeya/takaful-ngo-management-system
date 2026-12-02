import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { CreateExpenseDto, ListExpensesQuery, UpdateExpenseDto } from "./expense.type.js";

type DbClient = Prisma.TransactionClient | typeof prisma;
type ExpenseFilters = Pick<ListExpensesQuery, "search">;

const buildWhere = (filters: ExpenseFilters): Prisma.ExpenseCategoryWhereInput => ({
  ...(filters.search !== undefined && { name: { contains: filters.search, mode: "insensitive" } }),
});

export const create = async (data: CreateExpenseDto, tx: DbClient = prisma) =>
  tx.expenseCategory.create({ data });

export const findMany = async (filters: ExpenseFilters, skip: number, take: number) =>
  prisma.expenseCategory.findMany({
    where: buildWhere(filters),
    orderBy: { name: "asc" },
    skip,
    take,
  });

export const count = async (filters: ExpenseFilters) =>
  prisma.expenseCategory.count({ where: buildWhere(filters) });

export const findById = async (id: bigint, tx: DbClient = prisma) =>
  tx.expenseCategory.findUnique({ where: { id } });

export const findByName = async (name: string, tx: DbClient = prisma) =>
  tx.expenseCategory.findUnique({ where: { name } });

export const update = async (id: bigint, data: UpdateExpenseDto, tx: DbClient = prisma) =>
  tx.expenseCategory.update({ where: { id }, data });