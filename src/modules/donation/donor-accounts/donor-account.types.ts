import type { z } from "zod";
import type {
  accountIdParamsSchema,
  closeDonorAccountSchema,
  createDonorAccountSchema,
  donorAccountParamsSchema,
  donorIdParamsSchema,
  listDonorAccountsQuerySchema,
  updateDonorAccountSchema,
} from "./donor-account.schema.js";

export type CreateDonorAccountDto = z.infer<typeof createDonorAccountSchema>;
export type UpdateDonorAccountDto = z.infer<typeof updateDonorAccountSchema>;
export type CloseDonorAccountDto = z.infer<typeof closeDonorAccountSchema>;
export type AccountIdParams = z.infer<typeof accountIdParamsSchema>;
export type DonorIdParams = z.infer<typeof donorIdParamsSchema>;
export type DonorAccountParams = z.infer<typeof donorAccountParamsSchema>;
export type ListDonorAccountsQuery = z.infer<typeof listDonorAccountsQuerySchema>;
