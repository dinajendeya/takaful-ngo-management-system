import type { z } from "zod";
import type { createTransactionSchema } from "./transaction.schema.js";

export type CreateTransactionDto = z.infer<typeof createTransactionSchema>;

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