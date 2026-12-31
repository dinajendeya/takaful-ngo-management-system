import { z } from "zod";
import { ParcelTemplateStatus } from "../../generated/prisma/enums.js";
import { idSchema } from "../../common/schemas/common.schema.js";

const parcelItemSchema = z.object({
  itemId: idSchema,
  quantity: z.number().positive(),
});

export const createTemplateSchema = z.object({
  name: z.string().min(1).max(150),
  categoryId: idSchema,
  description: z.string().max(5000).optional(),
  items: z.array(parcelItemSchema).min(1, "A template must have at least one item"),
  status: z.enum(ParcelTemplateStatus).optional(),
});

export const updateTemplateSchema = z.object({
  name: z.string().min(1).max(150).optional(),
  categoryId: idSchema.optional(),
  description: z.string().max(5000).optional(),
  status: z.enum(ParcelTemplateStatus).optional(),
  items: z.array(parcelItemSchema).min(1).optional(),
});

export const listParcelTemplatesQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().trim().min(1).max(150).optional(),
  status: z.enum(ParcelTemplateStatus).optional(),
  categoryId: idSchema.optional(),
});