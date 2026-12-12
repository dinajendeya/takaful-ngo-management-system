import { z } from "zod";
import { idSchema, phoneSchema } from "../../common/schemas/common.schema.js";
import { paginationSchema } from "../../common/schemas/pagination.schema.js";
import { VolunteerStatus } from "../../generated/prisma/enums.js";

const emailSchema = z.email({ message: "Please provide a valid email address" })
  .trim()
  .toLowerCase();

export const applyVolunteerSchema = z.object({
  fullName: z.string({ message: "Full name is required" })
    .trim()
    .min(2, { message: "Full name must be at least 2 characters" })
    .max(150, { message: "Full name cannot exceed 150 characters" }),
  email: emailSchema,
  phone: phoneSchema,
  skills: z.string().trim().max(5000, { message: "Skills cannot exceed 5000 characters" }).optional(),
});

export const reviewVolunteerSchema = z.object({
  status: z.enum([VolunteerStatus.APPROVED, VolunteerStatus.REJECTED]),
  rejectionReason: z.string().trim().max(5000).optional(),
});

export const cancelVolunteerSchema = z.object({
  email: emailSchema,
});

export const assignVolunteerSchema = z.object({
  projectId: idSchema,
});

export const payStipendSchema = z.object({
  projectFundId: idSchema,
  amount: z.number().positive("Amount must be greater than 0"),
  notes: z.string().trim().max(5000).optional(),
});

export const listVolunteersQuerySchema = paginationSchema.extend({
  status: z.enum(VolunteerStatus).optional(),
  projectId: idSchema.optional(),
});

export const volunteerIdParamsSchema = z.object({ id: idSchema });
