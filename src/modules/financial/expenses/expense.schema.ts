import { z } from "zod";

export const createExpenseSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(5000).optional(),
});

export const updateExpenseSchema = createExpenseSchema.partial();

export const listExpensesQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().trim().min(1).max(100).optional(),
});