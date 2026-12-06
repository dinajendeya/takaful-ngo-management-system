import type { z } from "zod";
import type {
  donorChangePasswordSchema,
  donorLoginSchema,
  donorRefreshSchema,
  donorRegisterSchema,
} from "./donor-auth.schema.js";

export type DonorLoginDto = z.infer<typeof donorLoginSchema>;
export type DonorRegisterDto = z.infer<typeof donorRegisterSchema>;
export type DonorRefreshDto = z.infer<typeof donorRefreshSchema>;
export type DonorChangePasswordDto = z.infer<typeof donorChangePasswordSchema>;