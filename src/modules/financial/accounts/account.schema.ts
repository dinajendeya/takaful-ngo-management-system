import { z } from "zod";

export const createAccountSchema = z.object({
  name: z.string().min(1).max(255),
  currency: z.string().length(3).default("USD"),
  description: z.string().max(5000).optional(),
});

export const updateAccountSchema = createAccountSchema.partial();