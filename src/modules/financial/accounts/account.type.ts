import type { z } from "zod";
import type {
  accountParamsSchema,
  createAccountSchema,
  listAccountsQuerySchema,
  updateAccountSchema,
} from "./account.schema.js";

export type CreateAccountDto = z.infer<typeof createAccountSchema>;
export type UpdateAccountDto = z.infer<typeof updateAccountSchema>;
export type ListAccountsQuery = z.infer<typeof listAccountsQuerySchema>;
export type AccountParams = z.infer<typeof accountParamsSchema>;
