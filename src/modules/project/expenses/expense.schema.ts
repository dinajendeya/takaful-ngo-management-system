import { z } from "zod";
import { ProjectExpenseCategory } from "../../../generated/prisma/enums.js";
import { idParamsSchema, idSchema } from "../../../common/schemas/common.schema.js";
import { paginationSchema } from "../../../common/schemas/pagination.schema.js";

export const projectExpenseParamsSchema = idParamsSchema;

export const createProjectExpenseSchema = z.object({
  projectFundId: idSchema,
  category: z.enum(ProjectExpenseCategory),
  amount: z.number().positive("Amount must be greater than 0"),
  description: z.string().max(5000).optional(),
});

export const listProjectExpensesQuerySchema = z.object({
  projectFundId: idSchema.optional(),
  category: z.enum(ProjectExpenseCategory).optional(),
  volunteerId: idSchema.optional(),
}).extend(paginationSchema.shape);