import type { z } from "zod";
import type { createTransactionSchema, listTransactionsQuerySchema } from "./transaction.schema.js";
import type { Prisma } from "../../../generated/prisma/client.js";

export type CreateTransactionDto = z.infer<typeof createTransactionSchema>;
export type ListTransactionsQuery = z.infer<typeof listTransactionsQuerySchema>;

export type CreateTransactionData = {
  transactionType: "DONATION" | CreateTransactionDto["transactionType"];
  amount: Prisma.Decimal | number;
  currency: string;
  notes?: string;
  sourceAccountId?: bigint;
  destinationAccountId?: bigint;
  projectId?: bigint;
  projectTransactionId?: bigint;
  expenseCategoryId?: bigint;
  donationId?: bigint;
  createdById: bigint;
};