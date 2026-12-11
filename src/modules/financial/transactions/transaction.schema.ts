import { z } from "zod";
import { FinancialTransactionType } from "../../../generated/prisma/enums.js";
import { idParamsSchema, idSchema } from "../../../common/schemas/common.schema.js";
import { paginationSchema } from "../../../common/schemas/pagination.schema.js";

export const transactionParamsSchema = idParamsSchema;

const amountSchema = z.number().positive("Amount must be greater than zero");
const optionalNotesSchema = z.string().max(5000).optional();

export const createTransferSchema = z.object({
  sourceAccountId: idSchema,
  destinationAccountId: idSchema,
  amount: amountSchema,
  notes: optionalNotesSchema,
}).superRefine((data, context) => {
  if (data.sourceAccountId === data.destinationAccountId) {
    context.addIssue({
      code: "custom",
      path: ["destinationAccountId"],
      message: "Source and destination accounts must be different",
    });
  }
});

export const createAllocationSchema = z.object({
  sourceAccountId: idSchema,
  destinationAccountId: idSchema.optional(),
  projectId: idSchema,
  amount: amountSchema,
  notes: optionalNotesSchema,
}).superRefine((data, context) => {
  if (
    data.destinationAccountId !== undefined
    && data.sourceAccountId === data.destinationAccountId
  ) {
    context.addIssue({
      code: "custom",
      path: ["destinationAccountId"],
      message: "Source and destination accounts must be different",
    });
  }
});

export const createAdjustmentSchema = z.object({
  destinationAccountId: idSchema,
  amount: amountSchema,
  notes: z.string().min(1).max(5000),
});

export const listTransactionsQuerySchema = z.object({
  transactionType: z.enum(FinancialTransactionType).optional(),
  projectFundId: idSchema.optional(),
  search: z.string().trim().min(1).max(255).optional(),
}).extend(paginationSchema.shape);
