import { z } from "zod";
import { CategoryType } from "../../../../generated/prisma/enums.js";
import { idSchema } from "../../../../common/schemas/common.schema.js";

export const idParamsSchema = z.object({ id: idSchema });

export const createCategorySchema = z.object({
  name: z.enum(CategoryType),
  description: z.string().max(5000).optional(),
});

export const updateCategorySchema = createCategorySchema.partial();

export const listCategoriesQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});