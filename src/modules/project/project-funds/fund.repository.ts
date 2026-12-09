import { prisma } from "../../../lib/prisma.js";
import { Prisma, type Prisma as PrismaTypes } from "../../../generated/prisma/client.js";
import { FinancialTransactionType } from "../../../generated/prisma/enums.js";
import type { ProjectFundFilters } from "./fund.types.js";

const includeRelations = {
  project: { select: { id: true, name: true, status: true, projectManagerId: true } },
  financialAccount: true,
  _count: { select: { financialTransactions: true } },
};

export const findById = async (
  id: bigint,
  tx: PrismaTypes.TransactionClient | typeof prisma = prisma,
) =>
  tx.projectFund.findUnique({
    where: { id },
    include: {
      project: { include: { projectManager: { select: { id: true, fullName: true } } } },
      financialAccount: true,
      financialTransactions: {
        include: {
          donation: { include: { donor: true } },
          projectExpense: true,
        },
        orderBy: { createdAt: "desc" },
      },
    },
  });

export const findForPosting = async (
  id: bigint,
  tx: PrismaTypes.TransactionClient | typeof prisma = prisma,
) =>
  tx.projectFund.findUnique({
    where: { id },
    select: {
      id: true,
      projectId: true,
      financialAccountId: true,
      project: { select: { id: true, projectManagerId: true, name: true, status: true } },
      financialAccount: true,
      createdAt: true,
      updatedAt: true,
    },
  });

export const findByProjectFinancialAccount = async (
  projectId: bigint,
  financialAccountId: bigint,
  tx: PrismaTypes.TransactionClient | typeof prisma = prisma,
) =>
  tx.projectFund.findUnique({
    where: { projectId_financialAccountId: { projectId, financialAccountId } },
  });

export const upsertForDonation = async (
  projectId: bigint,
  financialAccountId: bigint,
  tx: PrismaTypes.TransactionClient | typeof prisma = prisma,
) =>
  tx.projectFund.upsert({
    where: { projectId_financialAccountId: { projectId, financialAccountId } },
    create: { projectId, financialAccountId },
    update: {},
  });

export const touch = async (
  id: bigint,
  tx: PrismaTypes.TransactionClient | typeof prisma = prisma,
) =>
  tx.projectFund.update({
    where: { id },
    data: { updatedAt: new Date() },
  });

const buildWhere = (filters: ProjectFundFilters): PrismaTypes.ProjectFundWhereInput => ({
  ...(filters.projectId && { projectId: filters.projectId }),
  ...(filters.financialAccountId && { financialAccountId: filters.financialAccountId }),
  ...(filters.projectManagerId !== undefined && {
    project: { projectManagerId: filters.projectManagerId },
  }),
});

export const findMany = async (filters: ProjectFundFilters, skip: number, take: number) =>
  prisma.projectFund.findMany({
    where: buildWhere(filters),
    include: includeRelations,
    skip,
    take,
    orderBy: { updatedAt: "desc" },
  });

export const count = async (filters: ProjectFundFilters) =>
  prisma.projectFund.count({ where: buildWhere(filters) });

export const calculateBalance = async (
  id: bigint,
  tx: PrismaTypes.TransactionClient | typeof prisma = prisma,
) => {
  const [credits, expenses] = await Promise.all([
    tx.financialTransaction.aggregate({
      where: {
        projectFundId: id,
        transactionType: { in: [
          FinancialTransactionType.ALLOCATION,
          FinancialTransactionType.PROJECT_DESIGNATED_DONATION,
        ] },
      },
      _sum: { amount: true },
    }),
    tx.financialTransaction.aggregate({
      where: { projectFundId: id, transactionType: FinancialTransactionType.PROJECT_EXPENSE },
      _sum: { amount: true },
    }),
  ]);
  return (credits._sum.amount ?? new Prisma.Decimal(0)).minus(expenses._sum.amount ?? 0);
};

export const calculateTotalReceived = async (
  id: bigint,
  tx: PrismaTypes.TransactionClient | typeof prisma = prisma,
) => {
  const received = await tx.financialTransaction.aggregate({
    where: {
      projectFundId: id,
      transactionType: { in: [
        FinancialTransactionType.ALLOCATION,
        FinancialTransactionType.PROJECT_DESIGNATED_DONATION,
      ] },
    },
    _sum: { amount: true },
  });
  return received._sum.amount ?? new Prisma.Decimal(0);
};

export const calculateTotalSpent = async (
  id: bigint,
  tx: PrismaTypes.TransactionClient | typeof prisma = prisma,
) => {
  const spent = await tx.financialTransaction.aggregate({
    where: { projectFundId: id, transactionType: FinancialTransactionType.PROJECT_EXPENSE },
    _sum: { amount: true },
  });
  return spent._sum.amount ?? new Prisma.Decimal(0);
};

export const lockForPosting = async (id: bigint, tx: PrismaTypes.TransactionClient) =>
  tx.$queryRaw`SELECT "id" FROM "project_funds" WHERE "id" = ${id} FOR UPDATE`;