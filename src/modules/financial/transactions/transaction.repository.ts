import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { CreateTransactionData, ListTransactionsQuery } from "./transaction.type.js";

type DbClient = Prisma.TransactionClient | typeof prisma;
type TransactionFilters = Pick<ListTransactionsQuery, "transactionType" | "search">;

const includeRelations = {
  sourceAccount: true,
  destinationAccount: true,
  project: true,
  projectTransaction: { include: { project: true } },
  expenseCategory: true,
  donation: true,
  createdBy: { select: { id: true, fullName: true } },
};

export const create = async (data: CreateTransactionData, tx: DbClient = prisma) =>
  tx.financialTransaction.create({
    data,
    include: includeRelations,
  });

const buildWhere = (filters: TransactionFilters): Prisma.FinancialTransactionWhereInput => ({
  ...(filters.transactionType !== undefined && { transactionType: filters.transactionType }),
  ...(filters.search !== undefined && { notes: { contains: filters.search, mode: "insensitive" } }),
});

export const findMany = async (filters: TransactionFilters, skip: number, take: number) =>
  prisma.financialTransaction.findMany({
    where: buildWhere(filters),
    include: includeRelations,
    orderBy: { createdAt: "desc" },
    skip,
    take,
  });

export const count = async (filters: TransactionFilters) =>
  prisma.financialTransaction.count({ where: buildWhere(filters) });

export const hasAccountTransactions = async (
  accountId: bigint,
  tx: DbClient = prisma,
) =>
  (await tx.financialTransaction.findFirst({
    where: {
      OR: [
        { sourceAccountId: accountId },
        { destinationAccountId: accountId },
      ],
    },
    select: { id: true },
  })) !== null;

export const findById = async (id: bigint) =>
  prisma.financialTransaction.findUnique({
    where: { id },
    include: includeRelations,
  });