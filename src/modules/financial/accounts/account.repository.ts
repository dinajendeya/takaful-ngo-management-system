import { prisma } from "../../../lib/prisma.js";
import { Prisma, type Prisma as PrismaTypes } from "../../../generated/prisma/client.js";
import { FinancialTransactionType } from "../../../generated/prisma/enums.js";
import type { CreateAccountDto, ListAccountsQuery, UpdateAccountDto } from "./account.type.js";

type DbClient = PrismaTypes.TransactionClient | typeof prisma;
type AccountFilters = Pick<ListAccountsQuery, "search">;
const receivedTypes = [
  FinancialTransactionType.DONATION,
  FinancialTransactionType.PROJECT_DESIGNATED_DONATION,
  FinancialTransactionType.TRANSFER,
  FinancialTransactionType.ALLOCATION,
  FinancialTransactionType.ADJUSTMENT,
];
const spentTypes = [
  FinancialTransactionType.EXPENSE,
  FinancialTransactionType.PROJECT_EXPENSE,
  FinancialTransactionType.SALARY,
  FinancialTransactionType.TRANSFER,
  FinancialTransactionType.ALLOCATION,
];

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

export const findByNameAndCurrency = async (
  name: string,
  currency: string,
  tx: DbClient = prisma,
) =>
  tx.financialAccount.findFirst({
    where: { name, currency },
    select: { id: true },
  });

export const update = async (id: bigint, data: UpdateAccountDto, tx: DbClient = prisma) =>
  tx.financialAccount.update({ where: { id }, data });

export const deactivate = async (id: bigint, tx: DbClient = prisma) =>
  tx.financialAccount.update({ where: { id }, data: { isActive: false } });

export const calculateTotalReceived = async (
  id: bigint,
  tx: DbClient = prisma,
) => {
  const received = await tx.financialTransaction.aggregate({
    where: { destinationAccountId: id, transactionType: { in: receivedTypes } },
    _sum: { amount: true },
  });
  return received._sum.amount ?? new Prisma.Decimal(0);
};

export const calculateTotalSpent = async (
  id: bigint,
  tx: DbClient = prisma,
) => {
  const spent = await tx.financialTransaction.aggregate({
    where: {
      sourceAccountId: id,
      transactionType: { in: spentTypes },
      OR: [
        { transactionType: { not: FinancialTransactionType.ALLOCATION } },
        { destinationAccountId: { not: null } },
      ],
    },
    _sum: { amount: true },
  });
  return spent._sum.amount ?? new Prisma.Decimal(0);
};

export const calculateBalance = async (id: bigint, tx: DbClient = prisma) => {
  const [received, spent] = await Promise.all([
    calculateTotalReceived(id, tx),
    calculateTotalSpent(id, tx),
  ]);
  return received.minus(spent);
};

export const calculateAvailableForAllocation = async (id: bigint, tx: DbClient = prisma) => {
  const [balance, funds] = await Promise.all([
    calculateBalance(id, tx),
    tx.projectFund.findMany({ where: { financialAccountId: id }, select: { id: true } }),
  ]);
  const fundBalances = await Promise.all(funds.map(async (fund) => {
    const [credits, expenses] = await Promise.all([
      tx.financialTransaction.aggregate({
        where: {
          projectFundId: fund.id,
          transactionType: { in: [
            FinancialTransactionType.ALLOCATION,
            FinancialTransactionType.PROJECT_DESIGNATED_DONATION,
          ] },
        },
        _sum: { amount: true },
      }),
      tx.financialTransaction.aggregate({
        where: { projectFundId: fund.id, transactionType: FinancialTransactionType.PROJECT_EXPENSE },
        _sum: { amount: true },
      }),
    ]);
    return (credits._sum.amount ?? new Prisma.Decimal(0)).minus(expenses._sum.amount ?? 0);
  }));
  const allocated = fundBalances.reduce((total, balance) => total.plus(balance), new Prisma.Decimal(0));
  return balance.minus(allocated);
};

export const hasProjectFunds = async (id: bigint, tx: DbClient = prisma) =>
  (await tx.projectFund.findFirst({ where: { financialAccountId: id }, select: { id: true } })) !== null;

export const lockForPosting = async (id: bigint, tx: PrismaTypes.TransactionClient) =>
  tx.$queryRaw`SELECT "id" FROM "financial_accounts" WHERE "id" = ${id} FOR UPDATE`;