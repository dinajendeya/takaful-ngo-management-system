import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { CreateAccountDto, ListAccountsQuery, UpdateAccountDto } from "./account.type.js";

type DbClient = Prisma.TransactionClient | typeof prisma;
type AccountFilters = Pick<ListAccountsQuery, "search">;

const buildWhere = (filters: AccountFilters): Prisma.FinancialAccountWhereInput => ({
  ...(filters.search !== undefined && {
    OR: [
      { name: { contains: filters.search, mode: "insensitive" } },
      { currency: { contains: filters.search, mode: "insensitive" } },
    ],
  }),
});

export const create = async (data: CreateAccountDto, tx: DbClient = prisma) =>
  tx.financialAccount.create({ data });

export const findMany = async (filters: AccountFilters, skip: number, take: number) =>
  prisma.financialAccount.findMany({
    where: buildWhere(filters),
    orderBy: { name: "asc" },
    skip,
    take,
  });

export const count = async (filters: AccountFilters) =>
  prisma.financialAccount.count({ where: buildWhere(filters) });

export const findById = async (id: bigint, tx: DbClient = prisma) =>
  tx.financialAccount.findUnique({ where: { id } });

export const update = async (id: bigint, data: UpdateAccountDto, tx: DbClient = prisma) =>
  tx.financialAccount.update({ where: { id }, data });

export const deactivate = async (id: bigint, tx: DbClient = prisma) =>
  tx.financialAccount.update({ where: { id }, data: { isActive: false } });