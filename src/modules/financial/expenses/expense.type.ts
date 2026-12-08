import type { z } from "zod";
import type {
  createExpenseSchema,
  expenseParamsSchema,
  listExpensesQuerySchema,
} from "./expense.schema.js";

export type CreateExpenseDto = z.infer<typeof createExpenseSchema>;
export type ListExpensesQuery = z.infer<typeof listExpensesQuerySchema>;
export type ExpenseParams = z.infer<typeof expenseParamsSchema>;

export type ExpenseFilters = {
  category?: ListExpensesQuery["category"];
  financialAccountId?: bigint;
  createdById?: bigint;
  currency?: ListExpensesQuery["currency"];
  after?: Date;
  before?: Date;
};