import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { CreateAccountDto, UpdateAccountDto } from "./account.type.js";

type DbClient = Prisma.TransactionClient | typeof prisma;

export const create = async (data: CreateAccountDto, tx: DbClient = prisma) =>
  tx.financialAccount.create({ data });

export const findMany = async () =>
  prisma.financialAccount.findMany({ orderBy: { name: "asc" } });

export const findById = async (id: bigint, tx: DbClient = prisma) =>
  tx.financialAccount.findUnique({ where: { id } });

export const update = async (id: bigint, data: UpdateAccountDto, tx: DbClient = prisma) =>
  tx.financialAccount.update({ where: { id }, data });

export const deactivate = async (id: bigint, tx: DbClient = prisma) =>
  tx.financialAccount.update({ where: { id }, data: { isActive: false } });