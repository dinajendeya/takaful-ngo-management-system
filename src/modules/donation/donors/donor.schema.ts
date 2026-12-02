import { z } from "zod";
import { DonorAccountStatus, DonorType } from "../../../generated/prisma/enums.js";
import { donorRegisterSchema } from "../donor-auth/donor-auth.schema.js";

export const adminCreateDonorSchema = donorRegisterSchema;

// Donor updating their own profile
export const updateDonorProfileSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  contactPerson: z.string().min(1).max(255).optional(),
  phone: z.string().min(5).max(30).optional(),
});

// Admin updating a donor's profile
export const adminUpdateDonorSchema = updateDonorProfileSchema.extend({
  donorType: z.enum(DonorType).optional(),
  notes: z.string().max(5000).optional(),
});

export const createDonorAccountSchema = z.object({
  currency: z.string().trim().toUpperCase().length(3),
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
  id: z.string().regex(/^[1-9]\d*$/, "Invalid donor ID"),
  accountId: z.string().regex(/^[1-9]\d*$/, "Invalid donor account ID"),
});

export const accountIdParamsSchema = z.object({
  accountId: z.string().regex(/^[1-9]\d*$/, "Invalid donor account ID"),
});

export const listDonorsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().trim().min(1).max(255).optional(),
});

export const listDonorAccountsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  status: z.enum(DonorAccountStatus).optional(),
});