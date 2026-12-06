import { z } from "zod";
import { idSchema } from "../../../common/schemas/common.schema.js";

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

export const monetaryDistributionIdParamsSchema = z.object({ id: idSchema });
export const monetaryDistributionProjectParamsSchema = z.object({ projectId: idSchema });
export const monetaryDistributionDistributorParamsSchema = z.object({ distributorId: idSchema });

