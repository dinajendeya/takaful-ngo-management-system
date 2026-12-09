import { z } from "zod";
import { idSchema } from "../../../common/schemas/common.schema.js";

export const createParcelDistributionSchema = z.object({
  projectId: idSchema,
  familyId: idSchema,
  parcelTemplateIds: z.array(idSchema).min(1, "At least one parcel must be selected"),
  notes: z.string().max(5000).optional(),
}).refine(
  (data) => new Set(data.parcelTemplateIds).size === data.parcelTemplateIds.length,
  { message: "Duplicate parcel templates are not allowed", path: ["parcelTemplateIds"] },
);

