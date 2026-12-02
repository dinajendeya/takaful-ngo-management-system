import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { ProjectTransactionFilters } from "./transaction.types.js";

const includeRelations = {
  project: { select: { id: true, name: true, status: true } },
  _count: { select: { expenses: true, financialTransactions: true } },
};

export const findById = async (
  id: bigint,
  tx: Prisma.TransactionClient | typeof prisma = prisma,
) =>
  tx.projectTransaction.findUnique({
    where: { id },
    include: {
      project: true,
      expenses: { include: { createdBy: true }, orderBy: { createdAt: "desc" } },
      financialTransactions: {
        include: { donation: { include: { donor: true } } },
        orderBy: { createdAt: "desc" },
      },
    },
  });

export const findForPosting = async (
  id: bigint,
  tx: Prisma.TransactionClient | typeof prisma = prisma,
) =>
  tx.projectTransaction.findUnique({
    where: { id },
    select: {
      id: true,
      projectId: true,
      currency: true,
      totalReceived: true,
      totalSpent: true,
      balance: true,
      createdAt: true,
      updatedAt: true,
    },
  });

export const findByProjectCurrency = async (
  projectId: bigint,
  currency: string,
  tx: Prisma.TransactionClient | typeof prisma = prisma,
) =>
  tx.projectTransaction.findUnique({
    where: { projectId_currency: { projectId, currency } },
  });

export const recordDonationReceipt = async (
  projectId: bigint,
  currency: string,
  amount: Prisma.Decimal | number,
  tx: Prisma.TransactionClient | typeof prisma = prisma,
) =>
  tx.projectTransaction.upsert({
    where: { projectId_currency: { projectId, currency } },
    create: {
      projectId,
      currency,
      totalReceived: amount,
      balance: amount,
    },
    update: {
      totalReceived: { increment: amount },
      balance: { increment: amount },
    },
  });

const buildWhere = (filters: ProjectTransactionFilters): Prisma.ProjectTransactionWhereInput => ({
  ...(filters.projectId && { projectId: filters.projectId }),
  ...(filters.currency && { currency: filters.currency }),
});

export const findMany = async (filters: ProjectTransactionFilters, skip: number, take: number) =>
  prisma.projectTransaction.findMany({
    where: buildWhere(filters),
    include: includeRelations,
    skip,
    take,
    orderBy: { updatedAt: "desc" },
  });

export const count = async (filters: ProjectTransactionFilters) =>
  prisma.projectTransaction.count({ where: buildWhere(filters) });

export const updateBalance = async (
  id: bigint,
  data: { Received?: number; Spent?: number; balance: number },
  tx: Prisma.TransactionClient | typeof prisma = prisma,
) => {
  return tx.projectTransaction.update({
    where: { id },
    data: {
      ...(data.Received !== undefined && { totalReceived: { increment: data.Received } }),
      ...(data.Spent !== undefined && { totalSpent: { increment: data.Spent } }),
      balance: { increment: data.balance },
    },
  });
};