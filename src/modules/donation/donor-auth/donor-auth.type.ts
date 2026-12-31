import type { z } from "zod";
import type {
  donorChangePasswordSchema,
  donorForgotPasswordSchema,
  donorLoginSchema,
  donorRefreshSchema,
  donorRegisterSchema,
  donorResendVerificationSchema,
  donorResetPasswordSchema,
  donorVerifyEmailSchema,
} from "./donor-auth.schema.js";

export type DonorLoginDto = z.infer<typeof donorLoginSchema>;
export type DonorRegisterDto = z.infer<typeof donorRegisterSchema>;
export type DonorRefreshDto = z.infer<typeof donorRefreshSchema>;
export type DonorChangePasswordDto = z.infer<typeof donorChangePasswordSchema>;
export type DonorForgotPasswordDto = z.infer<typeof donorForgotPasswordSchema>;
export type DonorResetPasswordDto = z.infer<typeof donorResetPasswordSchema>;
export type DonorVerifyEmailDto = z.infer<typeof donorVerifyEmailSchema>;
export type DonorResendVerificationDto = z.infer<typeof donorResendVerificationSchema>;