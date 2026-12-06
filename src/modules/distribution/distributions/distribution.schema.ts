import { z } from "zod";
import { idSchema } from "../../../common/schemas/common.schema.js";

export const listDistributionsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

export const distributionProjectParamsSchema = z.object({ projectId: idSchema });
export const distributionDistributorParamsSchema = z.object({ distributorId: idSchema });

