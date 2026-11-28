import { prisma } from "../../../lib/prisma.js";
import type { CreateExpenseDto, UpdateExpenseDto } from "./expense.type.js";

export const create = async (data: CreateExpenseDto) =>
  prisma.expenseCategory.create({ data });

export const findMany = async () =>
  prisma.expenseCategory.findMany({ orderBy: { name: "asc" } });

export const findById = async (id: bigint) =>
  prisma.expenseCategory.findUnique({ where: { id } });

export const findByName = async (name: string) =>
  prisma.expenseCategory.findUnique({ where: { name } });

export const update = async (id: bigint, data: UpdateExpenseDto) =>
  prisma.expenseCategory.update({ where: { id }, data });