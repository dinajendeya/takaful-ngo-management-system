import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { CreateExpenseDto, UpdateExpenseDto } from "./expense.type.js";

type DbClient = Prisma.TransactionClient | typeof prisma;

export const create = async (data: CreateExpenseDto, tx: DbClient = prisma) =>
  tx.expenseCategory.create({ data });

export const findMany = async () =>
  prisma.expenseCategory.findMany({ orderBy: { name: "asc" } });

export const findById = async (id: bigint, tx: DbClient = prisma) =>
  tx.expenseCategory.findUnique({ where: { id } });

export const findByName = async (name: string, tx: DbClient = prisma) =>
  tx.expenseCategory.findUnique({ where: { name } });

export const update = async (id: bigint, data: UpdateExpenseDto, tx: DbClient = prisma) =>
  tx.expenseCategory.update({ where: { id }, data });