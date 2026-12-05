import { z } from "zod";
import { idSchema } from "../../../common/schemas/common.schema.js";

export const createDistributionSchema = z.object({
  projectId: idSchema,
  familyId: idSchema,
  parcelTemplateIds: z.array(idSchema).min(1, "At least one parcel must be selected"),
  notes: z.string().max(5000).optional(),
});

export const listDistributionsQuerySchema = z.object({
  projectId: idSchema.optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});