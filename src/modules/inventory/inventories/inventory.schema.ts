import { z } from "zod";
import { idSchema } from "../../../common/schemas/common.schema.js";

export const idParamsSchema = z.object({ id: idSchema });

export const createInventorySchema = z.object({
  name: z.string().min(1).max(150),
  branchId: idSchema,
  location: z.string().optional(),
});

export const updateInventorySchema = z.object({
  name: z.string().min(1).max(150).optional(),
  location: z.string().optional(),
});

export const listInventoriesQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().trim().min(1).max(150).optional(),
});