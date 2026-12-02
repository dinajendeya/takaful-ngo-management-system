import { z } from "zod";
import { FinancialTransactionType } from "../../../generated/prisma/enums.js";
import { idSchema } from "../../../common/schemas/common.schema.js";

const creatableTransactionTypes = [
  FinancialTransactionType.ALLOCATION,
  FinancialTransactionType.EXPENSE,
  FinancialTransactionType.TRANSFER,
] as const;

export const createTransactionSchema = z.object({
  transactionType: z.enum(creatableTransactionTypes),
  amount: z.number().positive("Amount must be greater than zero"),
  currency: z.string().length(3).optional(),
  notes: z.string().max(5000).optional(),
  sourceAccountId: idSchema.optional(),
  destinationAccountId: idSchema.optional(),
  projectTransactionId: idSchema.optional(),
  expenseCategoryId: idSchema.optional(),
}).superRefine((data, context) => {
  const requireField = (condition: boolean, field: string, message: string) => {
    if (!condition) {
      context.addIssue({ code: "custom", path: [field], message });
    }
  };
  const forbidField = (condition: boolean, field: string, message: string) => {
    if (condition) {
      context.addIssue({ code: "custom", path: [field], message });
    }
  };

  if (data.transactionType === FinancialTransactionType.TRANSFER) {
    requireField(!!data.sourceAccountId, "sourceAccountId", "Source account is required for transfers");
    requireField(!!data.destinationAccountId, "destinationAccountId", "Destination account is required for transfers");
    if (data.sourceAccountId && data.sourceAccountId === data.destinationAccountId) {
      context.addIssue({
        code: "custom",
        path: ["destinationAccountId"],
        message: "Source and destination accounts must be different",
      });
    }
    forbidField(!!data.projectTransactionId, "projectTransactionId", "Project transaction is only valid for allocations");
    forbidField(!!data.expenseCategoryId, "expenseCategoryId", "Expense category is only valid for expenses");
  } else if (data.transactionType === FinancialTransactionType.EXPENSE) {
    requireField(!!data.sourceAccountId, "sourceAccountId", "Source account is required for expenses");
    requireField(!!data.expenseCategoryId, "expenseCategoryId", "Expense category is required for expenses");
    forbidField(!!data.destinationAccountId, "destinationAccountId", "Destination account is only valid for transfers");
    forbidField(!!data.projectTransactionId, "projectTransactionId", "Project transaction is only valid for allocations");
  } else {
    requireField(!!data.sourceAccountId, "sourceAccountId", "Source account is required for allocations");
    requireField(!!data.projectTransactionId, "projectTransactionId", "Project transaction is required for allocations");
    forbidField(!!data.destinationAccountId, "destinationAccountId", "Destination account is only valid for transfers");
    forbidField(!!data.expenseCategoryId, "expenseCategoryId", "Expense category is only valid for expenses");
  }
});

export const listTransactionsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  transactionType: z.enum(FinancialTransactionType).optional(),
  search: z.string().trim().min(1).max(255).optional(),
});
