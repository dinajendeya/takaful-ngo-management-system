import { z } from "zod";
import { ProjectExpenseCategory } from "../../../generated/prisma/enums.js";
import { idSchema } from "../../../common/schemas/common.schema.js";

export const createProjectExpenseSchema = z.object({
  projectTransactionId: idSchema,
  category: z.enum(ProjectExpenseCategory),
  amount: z.number().positive("Amount must be greater than 0"),
  description: z.string().max(5000).optional(),
});

export const listProjectExpensesQuerySchema = z.object({
  projectTransactionId: idSchema.optional(),
  category: z.enum(ProjectExpenseCategory).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});