import { z } from "zod";
import { idSchema } from "../../../common/schemas/common.schema.js";

export const createMonetaryDistributionSchema = z.object({
  familyId: idSchema,
  projectMonetaryAidId: idSchema,
  financialAccountId: idSchema,
  notes: z.string().max(5000).optional(),
});

