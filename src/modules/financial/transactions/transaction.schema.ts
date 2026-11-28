import { z } from "zod";
import { FinancialTransactionType } from "../../../generated/prisma/enums.js";

const idString = z.string().regex(/^\d+$/, "Invalid id");

export const createTransactionSchema = z.object({
  transactionType: z.enum(Object.values(FinancialTransactionType)),
  amount: z.number().positive("Amount must be greater than zero"),
  currency: z.string().length(3).default("USD"),
  notes: z.string().max(5000).optional(),
  
  donationId: idString.optional(),
  sourceAccountId: idString.optional(),
  destinationAccountId: idString.optional(),
  projectId: idString.optional(),
  expenseCategoryId: idString.optional(),
}).refine((data) => data.transactionType === FinancialTransactionType.DONATION && !data.donationId, {message: "Donaition Id is required when the transaction type is Donation", path: ["donationId"],})
.refine((data) => data.transactionType === FinancialTransactionType.ALLOCATION && !data.projectId, {message: "project Id is required when the transaction type is Allocation", path: ["projectId"],})
.refine((data) => data.transactionType === FinancialTransactionType.EXPENSE && !data.expenseCategoryId, {message: "expense category Id is required when the transaction type is expense", path: ["expenseCategoryId"],})
.refine((data) => data.transactionType === FinancialTransactionType.ALLOCATION && (!data.sourceAccountId || !data.destinationAccountId), {message: "Source account Id and destination account Id is required when the transaction type is Transfer", path: ["sourceAccountId", "destinationAccountId"],})

;