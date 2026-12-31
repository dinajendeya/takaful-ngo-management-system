import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { CreateTransactionData, TransactionFilters } from "./transaction.type.js";
import { FinancialTransactionType } from "../../../generated/prisma/enums.js";

import type { DbClient } from "../../../common/types/db-client.type.js";
const includeRelations = {
  sourceAccount: true,
  destinationAccount: true,
  projectFund: { include: { project: true, financialAccount: true } },
  projectExpense: true,
  expense: true,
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
  ...(filters.projectFundId !== undefined && { projectFundId: filters.projectFundId }),
  ...(filters.projectManagerId !== undefined && {
    AND: [
      {
        transactionType: {
          in: [
            FinancialTransactionType.PROJECT_DESIGNATED_DONATION,
            FinancialTransactionType.ALLOCATION,
            FinancialTransactionType.PROJECT_EXPENSE,
          ],
        },
      },
      { projectFund: { is: { project: { projectManagerId: filters.projectManagerId } } } },
    ],
  }),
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

export const findById = async (id: bigint, tx: DbClient = prisma, projectManagerId?: bigint) =>
  tx.financialTransaction.findFirst({
    where: {
      id,
      ...(projectManagerId !== undefined && buildWhere({ projectManagerId })),
    },
    include: includeRelations,
  });