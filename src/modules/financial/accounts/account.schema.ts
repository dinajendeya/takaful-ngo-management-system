import { z } from "zod";

export const createAccountSchema = z.object({
  name: z.string().min(1).max(255),
  currency: z.enum(["ILS", "USD", "JOD"]).default("USD"),
  description: z.string().max(5000).optional(),
});

export const updateAccountSchema = createAccountSchema.partial();

export const listAccountsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().trim().min(1).max(255).optional(),
});