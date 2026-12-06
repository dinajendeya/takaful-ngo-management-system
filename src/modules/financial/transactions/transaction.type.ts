import type { z } from "zod";
import type {
  createTransactionSchema,
  listTransactionsQuerySchema,
  transactionParamsSchema,
} from "./transaction.schema.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { FinancialTransactionType } from "../../../generated/prisma/enums.js";

export type CreateTransactionDto = z.infer<typeof createTransactionSchema>;
export type ListTransactionsQuery = z.infer<typeof listTransactionsQuerySchema>;
export type TransactionParams = z.infer<typeof transactionParamsSchema>;

export type CreateTransactionData = {
  transactionType: FinancialTransactionType;
  amount: Prisma.Decimal | number;
  currency: string;
  notes?: string;
  sourceAccountId?: bigint;
  destinationAccountId?: bigint;
  projectFundId?: bigint;
  projectExpenseId?: bigint;
  expenseCategoryId?: bigint;
  donationId?: bigint;
  createdById: bigint;
};

export type TransactionFilters = Pick<ListTransactionsQuery, "transactionType" | "search"> & {
  projectFundId?: bigint;
  projectManagerId?: bigint;
};