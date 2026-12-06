import { z } from "zod";
import { idParamsSchema } from "../../../common/schemas/common.schema.js";
import { paginationSchema } from "../../../common/schemas/pagination.schema.js";

export const accountParamsSchema = idParamsSchema;

export const createAccountSchema = z.object({
  name: z.string().min(1).max(255),
  currency: z.enum(["ILS", "USD", "JOD"]).default("USD"),
  description: z.string().max(5000).optional(),
});

export const updateAccountSchema = createAccountSchema.partial();

export const listAccountsQuerySchema = z.object({
  search: z.string().trim().min(1).max(255).optional(),
}).extend(paginationSchema.shape);