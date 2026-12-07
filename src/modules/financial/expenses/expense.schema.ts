import { z } from "zod";
import { paginationSchema } from "../../../common/schemas/pagination.schema.js";
import { idParamsSchema } from "../../../common/schemas/common.schema.js";

export const expenseParamsSchema = idParamsSchema;

export const createExpenseSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(5000).optional(),
});

export const updateExpenseSchema = createExpenseSchema.partial();

export const listExpensesQuerySchema = z.object({
  search: z.string().trim().min(1).max(100).optional(),
}).extend(paginationSchema.shape);