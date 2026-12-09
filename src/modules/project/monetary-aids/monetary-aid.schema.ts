import { z } from "zod";
import { idSchema } from "../../../common/schemas/common.schema.js";


export const projectMonetaryAidParamsSchema = z.object({
  projectId: idSchema,
  aidId: idSchema,
});

export const projectMonetaryAidsParamsSchema = z.object({
  projectId: idSchema,
});

export const createProjectMonetaryAidSchema = z.object({
  projectFundId: idSchema.nullable().optional(),
  targetQuantity: z.number().int().positive().default(1),
  amount: z.number().positive("Amount must be greater than 0"),
  currency: z.enum(["ILS", "USD", "JOD"]).nullable(),
  description: z.string().trim().min(1).max(255).optional(),
});

export const updateProjectMonetaryAidSchema = z.object({
  projectFundId: idSchema.nullable().optional(),
  targetQuantity: z.number().int().positive().optional(),
  amount: z.number().positive("Amount must be greater than 0").optional(),
  currency: z.enum(["ILS", "USD", "JOD"]).nullable().optional(),
  description: z.string().trim().min(1).max(255).nullable().optional(),
}).refine((data) => Object.keys(data).length > 0, {
  message: "At least one field must be provided",
});
