import type { z } from "zod";
import type { createCategorySchema, listCategoriesQuerySchema, updateCategorySchema } from "./category.schema.js";

export type CreateCategoryDto = z.infer<typeof createCategorySchema>;
export type UpdateCategoryDto = z.infer<typeof updateCategorySchema>;
export type ListCategoriesQuery = z.infer<typeof listCategoriesQuerySchema>;

