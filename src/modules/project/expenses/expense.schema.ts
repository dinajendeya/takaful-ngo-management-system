import { z } from "zod";
import { ProjectExpenseCategory } from "../../../generated/prisma/enums.js";
import { idSchema } from "../../../common/schemas/common.schema.js";

export const createProjectExpenseSchema = z.object({
  projectFundId: idSchema,
  category: z.enum(Object.values(ProjectExpenseCategory) as [string, ...string[]]),
  amount: z.number().positive("Amount must be greater than 0"),
  description: z.string().max(5000).optional(),
  transactionId: idSchema.optional(), // If paid via bank account, link the financial transaction
});

export const listProjectExpensesQuerySchema = z.object({
  projectFundId: idSchema.optional(),
  category: z.enum(Object.values(ProjectExpenseCategory) as [string, ...string[]]).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});