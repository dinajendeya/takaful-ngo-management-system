import { z } from "zod";
import { FinancialTransactionType } from "../../../generated/prisma/enums.js";
import { idParamsSchema, idSchema } from "../../../common/schemas/common.schema.js";
import { paginationSchema } from "../../../common/schemas/pagination.schema.js";

export const transactionParamsSchema = idParamsSchema;

const creatableTransactionTypes = [
  FinancialTransactionType.ALLOCATION,
  FinancialTransactionType.TRANSFER,
] as const;

export const createTransactionSchema = z.object({
  transactionType: z.enum(creatableTransactionTypes),
  amount: z.number().positive("Amount must be greater than zero"),
  currency: z.enum(["ILS", "USD", "JOD"]).optional(),
  notes: z.string().max(5000).optional(),
  sourceAccountId: idSchema.optional(),
  destinationAccountId: idSchema.optional(),
  projectId: idSchema.optional(),
}).superRefine((data, context) => {
  if (data.transactionType === FinancialTransactionType.TRANSFER) {
    if (!data.sourceAccountId) {
      context.addIssue({ code: "custom", path: ["sourceAccountId"], message: "Source account is required for transfers" });
    }
    if (!data.destinationAccountId) {
      context.addIssue({ code: "custom", path: ["destinationAccountId"], message: "Destination account is required for transfers" });
    }
    if (data.sourceAccountId && data.sourceAccountId === data.destinationAccountId) {
      context.addIssue({
        code: "custom",
        path: ["destinationAccountId"],
        message: "Source and destination accounts must be different",
      });
    }
    if (data.projectId) {
      context.addIssue({ code: "custom", path: ["projectId"], message: "Project is only valid for allocations" });
    }
  } else {
    if (!data.sourceAccountId) {
      context.addIssue({ code: "custom", path: ["sourceAccountId"], message: "Source account is required for allocations" });
    }
    if (!data.projectId) {
      context.addIssue({ code: "custom", path: ["projectId"], message: "Project is required for allocations" });
    }
    if (data.destinationAccountId) {
      context.addIssue({ code: "custom", path: ["destinationAccountId"], message: "Destination account is only valid for transfers" });
    }
  }
});

export const listTransactionsQuerySchema = z.object({
  transactionType: z.enum(FinancialTransactionType).optional(),
  projectFundId: idSchema.optional(),
  search: z.string().trim().min(1).max(255).optional(),
}).extend(paginationSchema.shape);
