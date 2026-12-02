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

type FinancialAccountRecord = NonNullable<Awaited<ReturnType<typeof findById>>>;
type BalanceAdjustment = Parameters<typeof adjustBalance>[2];

export const update = async (id: bigint, data: UpdateAccountDto, tx: DbClient = prisma) =>
  tx.financialAccount.update({ where: { id }, data });

export const deactivate = async (id: bigint, tx: DbClient = prisma) =>
  tx.financialAccount.update({ where: { id }, data: { isActive: false } });

export const adjustBalance = async (
  id: bigint,
  currency: string,
  data: {
    received?: Prisma.Decimal | number;
    spent?: Prisma.Decimal | number;
    balance: Prisma.Decimal | number;
    minimumBalance?: Prisma.Decimal | number;
  },
  tx: DbClient = prisma,
) =>
  tx.financialAccount.updateMany({
    where: {
      id,
      currency,
      isActive: true,
      ...(data.minimumBalance !== undefined && { balance: { gte: data.minimumBalance } }),
    },
    data: {
      ...(data.received !== undefined && { totalReceived: { increment: data.received } }),
      ...(data.spent !== undefined && { totalSpent: { increment: data.spent } }),
      balance: { increment: data.balance },
    },
  });

export const applyTransfer = async (
  sourceAccountId: bigint,
  destinationAccountId: bigint,
  currency: string,
  amount: number,
  tx: DbClient = prisma,
) => {
  if (sourceAccountId === destinationAccountId) {
    throw new Error("Source and destination accounts must be different");
  }

  const applyMovement = async (
    accountId: bigint,
    adjustment: BalanceAdjustment,
    failureMessage: string,
  ) => {
    const result = await adjustBalance(accountId, currency, adjustment, tx);
    if (result.count !== 1) throw new Error(failureMessage);
    const account = await findById(accountId, tx);
    if (!account) throw new Error("Financial account not found after balance update");
    return account;
  };
  const debitSource = () => applyMovement(
    sourceAccountId,
    { spent: amount, balance: -amount, minimumBalance: amount },
    "Source account is inactive, has changed currency, or has insufficient funds",
  );
  const creditDestination = () => applyMovement(
    destinationAccountId,
    { received: amount, balance: amount },
    "Destination account is inactive or has changed currency",
  );

  let sourceAccount: FinancialAccountRecord;
  let destinationAccount: FinancialAccountRecord;
  if (sourceAccountId < destinationAccountId) {
    sourceAccount = await debitSource();
    destinationAccount = await creditDestination();
  } else {
    destinationAccount = await creditDestination();
    sourceAccount = await debitSource();
  }
  return { sourceAccount, destinationAccount };
};