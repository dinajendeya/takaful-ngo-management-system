import { z } from "zod";
import { ExpenseCategoryEnum } from "../../../generated/prisma/enums.js";
import { idParamsSchema, idSchema } from "../../../common/schemas/common.schema.js";
import { paginationSchema } from "../../../common/schemas/pagination.schema.js";

export const expenseParamsSchema = idParamsSchema;

export const createExpenseSchema = z.object({
  category: z.enum(ExpenseCategoryEnum),
  amount: z.number().positive("Amount must be greater than zero"),
  financialAccountId: idSchema,
  description: z.string().trim().max(5000).optional(),
}).superRefine((data, context) => {
  if (data.category === ExpenseCategoryEnum.OTHER && !data.description) {
    context.addIssue({
      code: "custom",
      path: ["description"],
      message: "Description is required for OTHER expenses",
    });
  }
});

export const listExpensesQuerySchema = z.object({
  category: z.enum(ExpenseCategoryEnum).optional(),
  financialAccountId: idSchema.optional(),
  createdById: idSchema.optional(),
  currency: z.enum(["ILS", "USD", "JOD"]).optional(),
  after: z.coerce.date().optional(),
  before: z.coerce.date().optional(),
  sortBy: z.enum(["createdAt", "amount"]).default("createdAt"),
  sortOrder: z.enum(["asc", "desc"]).default("desc"),
}).extend(paginationSchema.shape).superRefine((data, context) => {
  if (data.after && data.before && data.after > data.before) {
    context.addIssue({
      code: "custom",
      path: ["before"],
      message: "Before date must be on or after after date",
    });
  }
});
