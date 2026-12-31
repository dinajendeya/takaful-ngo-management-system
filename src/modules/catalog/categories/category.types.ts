import type { z } from "zod";
import type { listCategoriesQuerySchema, updateCategorySchema } from "./category.schema.js";

export type UpdateCategoryDto = z.infer<typeof updateCategorySchema>;
export type ListCategoriesQuery = z.infer<typeof listCategoriesQuerySchema>;

