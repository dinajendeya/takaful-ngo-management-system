import type { z } from "zod";
import type {
  createProjectExpenseSchema,
  listProjectExpensesQuerySchema,
  projectExpenseParamsSchema,
} from "./expense.schema.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { ProjectExpenseCategory } from "../../../generated/prisma/enums.js";

export type CreateProjectExpenseDto = z.infer<typeof createProjectExpenseSchema>;
export type ListProjectExpensesQuery = z.infer<typeof listProjectExpensesQuerySchema>;
export type ProjectExpenseParams = z.infer<typeof projectExpenseParamsSchema>;

export type CreateProjectExpenseData = {
  projectFundId: bigint;
  category: ProjectExpenseCategory;
  amount: Prisma.Decimal | number;
  description?: string;
  familyReceivedMonetaryId?: bigint;
  volunteerId?: bigint;
  createdById: bigint;
};

export type ProjectExpenseFilters = {
  projectFundId?: bigint;
  category?: ProjectExpenseCategory;
  volunteerId?: bigint;
  projectManagerId?: bigint;
};