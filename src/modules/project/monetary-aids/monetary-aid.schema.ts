import { z } from "zod";
import { idSchema } from "../../../common/schemas/common.schema.js";

export const projectIdParamsSchema = z.object({
  projectId: idSchema,
});

export const createProjectMonetaryAidSchema = z.object({
  projectFundId: idSchema,
  amount: z.number().positive("Amount must be greater than 0"),
  currency: z.enum(["ILS", "USD", "JOD"]),
  description: z.string().trim().min(1).max(255).optional(),
});
