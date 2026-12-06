import type { z } from "zod";
import type {
  generatePayrollSchema,
  listPaymentsQuerySchema,
  paySalarySchema,
  paymentParamsSchema,
  updatePendingPaymentSchema,
} from "./payment.schema.js";

export type GeneratePayrollDto = z.infer<typeof generatePayrollSchema>;
export type ListPaymentsQuery = z.infer<typeof listPaymentsQuerySchema>;
export type PaySalaryDto = z.infer<typeof paySalarySchema>;
export type PaymentParams = z.infer<typeof paymentParamsSchema>;
export type UpdatePendingPaymentDto = z.infer<typeof updatePendingPaymentSchema>;

export type PaymentFilters = {
  status?: ListPaymentsQuery["status"];
  month?: number;
  year?: number;
  userId?: bigint;
};
