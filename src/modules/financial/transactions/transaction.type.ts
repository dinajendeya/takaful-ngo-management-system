import type { z } from "zod";
import type {
  createAdjustmentSchema,
  createAllocationSchema,
  createTransferSchema,
  listTransactionsQuerySchema,
  transactionParamsSchema,
} from "./transaction.schema.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { FinancialTransactionType } from "../../../generated/prisma/enums.js";

export type CreateTransferDto = z.infer<typeof createTransferSchema>;
export type CreateAllocationDto = z.infer<typeof createAllocationSchema>;
export type CreateAdjustmentDto = z.infer<typeof createAdjustmentSchema>;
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