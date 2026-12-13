import { z } from "zod";
import { Unit } from "../../../generated/prisma/enums.js";
import { idSchema } from "../../../common/schemas/common.schema.js";

const idString = z.string().regex(/^\d+$/, "Invalid id");

export const idParamsSchema = z.object({ id: idSchema });

export const createItemSchema = z.object({
  categoryId: idString,
  name: z.string().trim().min(1).max(150),
  unit: z.enum(Unit),
  description: z.string().max(5000).optional(),
});

export const updateItemSchema = createItemSchema.partial();

export const listItemsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  categoryId: idString.optional(),
  search: z.string().trim().min(1).max(150).optional(),
  includeDeleted: z.enum(["true", "false"])
    .transform((value) => value === "true")
    .optional()
    .default(false),
});
