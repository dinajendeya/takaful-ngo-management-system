import { z } from "zod";
import { idSchema } from "../../../common/schemas/common.schema.js";

export const listProjectTransactionsQuerySchema = z.object({
  projectId: idSchema.optional(),
  currency: z.string().length(3).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});