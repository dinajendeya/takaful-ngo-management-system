import { z } from "zod";
import { DonorType } from "../../../generated/prisma/enums.js";
import { donorRegisterSchema } from "../donor-auth/donor-auth.schema.js";
import { phoneSchema } from "../../../common/schemas/common.schema.js";

export const adminCreateDonorSchema = donorRegisterSchema;

// Donor updating their own profile
export const updateDonorProfileSchema = z.object({
  name: z.string().min(1).max(255).optional(),
  contactPerson: z.string().min(1).max(255).optional(),
  phone: phoneSchema.optional(),
});

// Admin updating a donor's profile
export const adminUpdateDonorSchema = updateDonorProfileSchema.extend({
  donorType: z.enum(DonorType).optional(),
  notes: z.string().max(5000).optional(),
});

export const listDonorsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().trim().min(1).max(255).optional(),
});
