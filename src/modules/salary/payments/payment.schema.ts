import { z } from "zod";
import { SalaryStatus } from "../../../generated/prisma/enums.js";
import { idParamsSchema, idSchema } from "../../../common/schemas/common.schema.js";
import { paginationSchema } from "../../../common/schemas/pagination.schema.js";

export const paymentParamsSchema = idParamsSchema;

export const generatePayrollSchema = z.object({
  month: z.number().int().min(1).max(12),
  year: z.number().int().min(1900).max(9999),
});

export const listPaymentsQuerySchema = z.object({
  status: z.enum(SalaryStatus).optional(),
  month: z.coerce.number().int().min(1).max(12).optional(),
  year: z.coerce.number().int().min(1900).max(9999).optional(),
  userId: idSchema.optional(),
}).extend(paginationSchema.shape);

export const paySalarySchema = z.object({
  financialAccountId: idSchema,
});

export const updatePendingPaymentSchema = z.object({
  deductions: z.number().min(0).optional(),
  bonuses: z.number().min(0).optional(),
}).refine((data) => Object.keys(data).length > 0, {
  message: "At least one payment adjustment must be provided",
});
