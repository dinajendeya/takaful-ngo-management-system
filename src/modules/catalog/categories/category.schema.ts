import { z } from "zod";
import { idSchema } from "../../../common/schemas/common.schema.js";

export const idParamsSchema = z.object({ id: idSchema });

export const updateCategorySchema = z.object({
  description: z.string().max(5000).optional(),
}).strict();

export const listCategoriesQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});