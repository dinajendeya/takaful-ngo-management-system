import { z } from "zod";
import { DonorType } from "../../../generated/prisma/enums.js";
import { passwordSchema } from "../../../common/schemas/common.schema.js";

export const donorRegisterSchema = z.object({
  name: z.string().min(1, "Name is required").max(255),
  contactPerson: z.string().min(1, "Contact person is required").max(255),
  phone: z.string().min(5, "Phone is too short").max(30),
  email: z.string().email("Invalid email address").max(255),
  password: passwordSchema,
  donorType: z.enum(DonorType),
  currency: z.enum(["ILS", "USD", "JOD"]).default("USD"),
});

export const donorLoginSchema = z.object({
  email: z.email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export const donorRefreshSchema = z.object({
  refreshToken: z.string().min(1, "Refresh token is required"),
});

export const donorChangePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: passwordSchema,
});
