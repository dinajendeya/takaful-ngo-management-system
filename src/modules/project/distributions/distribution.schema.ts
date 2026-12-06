import { z } from "zod";
import { idSchema } from "../../../common/schemas/common.schema.js";

export const createDistributionSchema = z.object({
  projectId: idSchema,
  familyId: idSchema,
  parcelTemplateIds: z.array(idSchema).min(1, "At least one parcel must be selected"),
  notes: z.string().max(5000).optional(),
});

export const createMonetaryDistributionSchema = z.object({
  projectId: idSchema,
  familyId: idSchema,
  monetaries: z.array(z.object({
    projectMonetaryAidId: idSchema,
  })).min(1, "At least one monetary aid must be selected"),
  notes: z.string().max(5000).optional(),
}).refine(
  (data) => new Set(data.monetaries.map((aid) => aid.projectMonetaryAidId)).size === data.monetaries.length,
  { message: "Duplicate monetary aids are not allowed", path: ["monetaries"] },
);

const booleanQuerySchema = z.preprocess(
  (value) => value === "true" ? true : value === "false" ? false : value,
  z.boolean().optional(),
);

export const listDistributionsQuerySchema = z.object({
  projectId: idSchema.optional(),
  monetaryOnly: booleanQuerySchema,
  inventoryOnly: booleanQuerySchema,
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
}).refine(
  (data) => !(data.monetaryOnly && data.inventoryOnly),
  { message: "A distribution cannot be both monetary and inventory", path: ["inventoryOnly"] },
);

export const distributionIdParamsSchema = z.object({ id: idSchema });
export const distributionProjectParamsSchema = z.object({ projectId: idSchema });