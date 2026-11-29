import type { z } from "zod";
import type { adminUpdateDonorSchema, closeDonorAccountSchema, createDonorAccountSchema, updateDonorAccountSchema } from "./donor.schema.js";
import type { donorRegisterSchema } from "../donor-auth/donor-auth.schema.js";

export type AdminCreateDonorDto = z.infer<typeof donorRegisterSchema>;
export type AdminUpdateDonorDto = z.infer<typeof adminUpdateDonorSchema>;
export type CreateDonorAccountDto = z.infer<typeof createDonorAccountSchema>;
export type UpdateDonorAccountDto = z.infer<typeof updateDonorAccountSchema>;
export type CloseDonorAccountDto = z.infer<typeof closeDonorAccountSchema>;
