import { z } from "zod";
import { FinancialTransactionType } from "../../../generated/prisma/enums.js";
import { idSchema } from "../../../common/schemas/common.schema.js";

export const createTransactionSchema = z.object({
  transactionType: z.enum(Object.values(FinancialTransactionType)),
  amount: z.number().positive("Amount must be greater than zero"),
  currency: z.string().length(3).default("USD"),
  notes: z.string().max(5000).optional(),
  
  donationId: idSchema.optional(),
  sourceAccountId: idSchema.optional(),
  destinationAccountId: idSchema.optional(),
  projectId: idSchema.optional(),
  expenseCategoryId: idSchema.optional(),
})// 1. DONATION: If type is DONATION, donationId must exist
.refine((data) => data.transactionType !== "DONATION" || !!data.donationId, {
  message: "Donation ID is required when the transaction type is DONATION",
  path: ["donationId"],
})
// 2. ALLOCATION: If type is ALLOCATION, projectId and sourceAccountId must exist
.refine((data) => data.transactionType !== "ALLOCATION" || (!!data.projectId && !!data.sourceAccountId), {
  message: "Project ID and Source Account ID are required when the transaction type is ALLOCATION",
  path: ["projectId", "sourceAccountId"],
})
// 3. EXPENSE: If type is EXPENSE, expenseCategoryId and sourceAccountId must exist
.refine((data) => data.transactionType !== "EXPENSE" || (!!data.expenseCategoryId && !!data.sourceAccountId), {
  message: "Expense Category ID and Source Account ID are required when the transaction type is EXPENSE",
  path: ["expenseCategoryId", "sourceAccountId"],
})
// 4. TRANSFER: If type is TRANSFER, sourceAccountId and destinationAccountId must exist
.refine((data) => data.transactionType !== "TRANSFER" || (!!data.sourceAccountId && !!data.destinationAccountId), {
  message: "Source Account ID and Destination Account ID are required when the transaction type is TRANSFER",
  path: ["sourceAccountId", "destinationAccountId"],
})
// 3. Forbidden Relations Based on Type
.refine((data) => data.transactionType === "DONATION" || !data.donationId, {
  message: "Donation ID is only valid for DONATION type",
  path: ["donationId"],
})
.refine((data) => data.transactionType === "ALLOCATION" || !data.projectId, {
  message: "Project ID is only valid for PROJECT_ALLOCATION type",
  path: ["projectId"],
})
.refine((data) => data.transactionType === "TRANSFER" || !(data.sourceAccountId && data.destinationAccountId), {
  message: "Source and Destination are only valid for TRANSFER type",
  path: ["sourceAccountId", "destinationAccountId"],
});

export const listTransactionsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  transactionType: z.enum(FinancialTransactionType).optional(),
  search: z.string().trim().min(1).max(255).optional(),
});
