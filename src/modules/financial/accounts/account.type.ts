import type { z } from "zod";
import type { createAccountSchema, updateAccountSchema } from "./account.schema.js";

export type CreateAccountDto = z.infer<typeof createAccountSchema>;
export type UpdateAccountDto = z.infer<typeof updateAccountSchema>;
