import type { z } from "zod";
import type { createExpenseSchema, updateExpenseSchema } from "./expense.schema.js";

export type CreateExpenseDto = z.infer<typeof createExpenseSchema>;
export type UpdateExpenseDto = z.infer<typeof updateExpenseSchema>;