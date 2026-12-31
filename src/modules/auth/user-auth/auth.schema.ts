import { z } from "zod";
import { emailSchema, passwordSchema } from "../../../common/schemas/common.schema.js";


export const loginSchema = z.object({
  email: emailSchema,
  password: z.string({ message: "Password is required" }).max(100, { message: "Password cannot exceed 100 characters" }),
});

export const refreshSchema = z.object({
  refreshToken: z.string({ message: "Refresh token is required" }),
});

export const logoutSchema = z.object({}).optional();

export const changePasswordSchema = z.object({
  currentPassword: z.string({ message: "Current password is required" }),
  newPassword: passwordSchema,
});

export const forgotPasswordSchema = z.object({ email: emailSchema });
export const resetPasswordSchema = z.object({
  token: z.string({ message: "Reset token is required" })
    .regex(/^[a-f0-9]{64}$/i, { message: "Invalid reset token" }),
  password: passwordSchema,
});

export const verifyEmailSchema = z.object({
  token: z.string({ message: "Verification token is required" })
    .regex(/^[a-f0-9]{64}$/i, { message: "Invalid verification token" }),
});

export const resendVerificationSchema = z.object({ email: emailSchema });
