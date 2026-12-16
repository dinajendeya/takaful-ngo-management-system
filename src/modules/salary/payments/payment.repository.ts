import { prisma } from "../../../lib/prisma.js";
import { Prisma, type Prisma as PrismaTypes } from "../../../generated/prisma/client.js";
import { FinancialTransactionType } from "../../../generated/prisma/enums.js";
import type { PaymentFilters } from "./payment.types.js";

type DbClient = PrismaTypes.TransactionClient | typeof prisma;

const includeRelations = {
  userSalary: {
    include: {
      user: { select: { id: true, fullName: true, email: true } },
    },
  },
  financialAccount: true,
  createdBy: { select: { id: true, fullName: true } },
  financialTransaction: true,
} satisfies Prisma.SalaryPaymentInclude;

export type PendingPaymentData = {
  userSalaryId: bigint;
  month: number;
  year: number;
  baseAmount: Prisma.Decimal;
  deductions: Prisma.Decimal;
  bonuses: Prisma.Decimal;
  netAmount: Prisma.Decimal;
  createdById: bigint;
};

export const withTransaction = <T>(work: (tx: PrismaTypes.TransactionClient) => Promise<T>) =>
  prisma.$transaction(work);

export const createManyPending = async (
  data: PendingPaymentData[],
  tx: DbClient = prisma,
) => {
  if (data.length === 0) return { count: 0 };
  return tx.salaryPayment.createMany({ data, skipDuplicates: true });
};

const buildWhere = (filters: PaymentFilters): Prisma.SalaryPaymentWhereInput => ({
  ...(filters.status !== undefined && { status: filters.status }),
  ...(filters.month !== undefined && { month: filters.month }),
  ...(filters.year !== undefined && { year: filters.year }),
  ...(filters.userId !== undefined && {
    userSalary: { is: { userId: filters.userId } },
  }),
});

export const findMany = async (filters: PaymentFilters, skip: number, take: number) =>
  prisma.salaryPayment.findMany({
    where: buildWhere(filters),
    include: includeRelations,
    orderBy: [{ year: "desc" }, { month: "desc" }, { id: "desc" }],
    skip,
    take,
  });

export const count = async (filters: PaymentFilters) =>
  prisma.salaryPayment.count({ where: buildWhere(filters) });

export const lockPayment = async (id: bigint, tx: PrismaTypes.TransactionClient) =>
  tx.$queryRaw`SELECT "id" FROM "salary_payments" WHERE "id" = ${id} FOR UPDATE`;

export const findById = async (id: bigint, tx: DbClient = prisma) =>
  tx.salaryPayment.findUnique({ where: { id }, include: includeRelations });

export const updateAmounts = async (
  id: bigint,
  data: { deductions: Prisma.Decimal; bonuses: Prisma.Decimal; netAmount: Prisma.Decimal },
  tx: DbClient = prisma,
) =>
  tx.salaryPayment.update({
    where: { id },
    data,
    include: includeRelations,
  });

export const markPaid = async (
  id: bigint,
  financialAccountId: bigint,
  netAmount: Prisma.Decimal,
  paidAt: Date,
  tx: DbClient = prisma,
) =>
  tx.salaryPayment.update({
    where: { id },
    data: { financialAccountId, netAmount, paidAt, status: "PAID" },
    include: includeRelations,
  });

export const createSalaryTransaction = async (
  data: {
    salaryPaymentId: bigint;
    sourceAccountId: bigint;
    amount: Prisma.Decimal;
    currency: string;
    createdById: bigint;
  },
  tx: DbClient = prisma,
) =>
  tx.financialTransaction.create({
    data: {
      transactionType: FinancialTransactionType.SALARY,
      salaryPaymentId: data.salaryPaymentId,
      sourceAccountId: data.sourceAccountId,
      amount: data.amount,
      currency: data.currency,
      createdById: data.createdById,
    },
    include: {
      sourceAccount: true,
      salaryPayment: true,
      createdBy: { select: { id: true, fullName: true } },
    },
  });
