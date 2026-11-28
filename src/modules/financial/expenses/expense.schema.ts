import { z } from "zod";

export const createExpenseSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(5000).optional(),
});

export const updateExpenseSchema = createExpenseSchema.partial();