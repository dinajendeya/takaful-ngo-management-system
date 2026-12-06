import { z } from "zod";
import { idSchema } from "../../../common/schemas/common.schema.js";

export const createParcelDistributionSchema = z.object({
  projectId: idSchema,
  familyId: idSchema,
  parcelTemplateIds: z.array(idSchema).min(1, "At least one parcel must be selected"),
  notes: z.string().max(5000).optional(),
});

export const parcelDistributionIdParamsSchema = z.object({ id: idSchema });
export const parcelDistributionProjectParamsSchema = z.object({ projectId: idSchema });
export const parcelDistributionDistributorParamsSchema = z.object({ distributorId: idSchema });

