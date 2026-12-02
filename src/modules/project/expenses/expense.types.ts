import type { z } from "zod";
import type { createProjectExpenseSchema, listProjectExpensesQuerySchema } from "./expense.schema.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { ProjectExpenseCategory } from "../../../generated/prisma/enums.js";

export type CreateProjectExpenseDto = z.infer<typeof createProjectExpenseSchema>;
export type ListProjectExpensesQuery = z.infer<typeof listProjectExpensesQuerySchema>;

export type CreateProjectExpenseData = {
  projectTransactionId: bigint;
  category: ProjectExpenseCategory;
  amount: Prisma.Decimal | number;
  description?: string;
  createdById: bigint;
};

export type ProjectExpenseFilters = {
  projectTransactionId?: bigint;
  category?: ProjectExpenseCategory;
};