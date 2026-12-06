import type { z } from "zod";
import type { adminUpdateDonorSchema, listDonorsQuerySchema, updateDonorProfileSchema } from "./donor.schema.js";
import type { donorRegisterSchema } from "../donor-auth/donor-auth.schema.js";

export type AdminCreateDonorDto = z.infer<typeof donorRegisterSchema>;
export type AdminUpdateDonorDto = z.infer<typeof adminUpdateDonorSchema>;
export type ListDonorsQuery = z.infer<typeof listDonorsQuerySchema>;
export type UpdateDonorProfileDto = z.infer<typeof updateDonorProfileSchema>;
