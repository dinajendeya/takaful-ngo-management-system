import type { z } from "zod";
import type { createTransactionSchema, listTransactionsQuerySchema } from "./transaction.schema.js";

export type CreateTransactionDto = z.infer<typeof createTransactionSchema>;
export type ListTransactionsQuery = z.infer<typeof listTransactionsQuerySchema>;

export type CreateTransactionData = {
  transactionType: "DONATION" | "ALLOCATION" | "EXPENSE" | "TRANSFER";
  amount: number;
  currency: string;
  notes?: string;
  sourceAccountId?: bigint;
  destinationAccountId?: bigint;
  projectId?: bigint;
  expenseCategoryId?: bigint;
  donationId?: bigint;
  createdById: bigint;
};