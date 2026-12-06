import { z } from "zod";
import { DonorAccountStatus } from "../../../generated/prisma/enums.js";
import { idSchema } from "../../../common/schemas/common.schema.js";

export const createDonorAccountSchema = z.object({
  currency: z.enum(["ILS", "USD", "JOD"]),
});

export const closeDonorAccountSchema = z.object({
  status: z.literal(DonorAccountStatus.CLOSED),
});

export const updateDonorAccountSchema = z.object({
  status: z.enum(DonorAccountStatus).optional(),
  flagged: z.boolean().optional(),
  flaggedReason: z.string().trim().max(5000).optional(),
}).refine((data) => {
  if (data.status === undefined || data.flagged === undefined) return true;
  return data.status === (data.flagged ? DonorAccountStatus.SUSPENDED : DonorAccountStatus.ACTIVE);
}, { message: "Account status conflicts with the flagged value" })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one account field must be provided",
  });

export const donorAccountParamsSchema = z.object({
  donorId: idSchema,
  accountId: idSchema,
});

export const donorIdParamsSchema = z.object({ donorId: idSchema });
export const accountIdParamsSchema = z.object({ accountId: idSchema });

export const listDonorAccountsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  status: z.enum(DonorAccountStatus).optional(),
});
