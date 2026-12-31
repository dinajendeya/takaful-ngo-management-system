import type { z } from "zod";
import type { createTemplateSchema, listParcelTemplatesQuerySchema, updateTemplateSchema } from "./parcel.schema.js";
import type { ParcelTemplateStatus } from "../../generated/prisma/enums.js";

export type CreateTemplateDto = z.infer<typeof createTemplateSchema>;
export type UpdateTemplateDto = z.infer<typeof updateTemplateSchema>;
export type ListParcelTemplatesQuery = z.infer<typeof listParcelTemplatesQuerySchema>;

export type CreateTemplateData = {
  name: string;
  categoryId: bigint;
  description?: string;
  status?: ParcelTemplateStatus;
  createdById: bigint;
  items: { itemId: bigint; quantity: number }[];
};

export type UpdateTemplateData = {
  name?: string;
  categoryId?: bigint;
  description?: string;
  status?: ParcelTemplateStatus;
  items?: { itemId: bigint; quantity: number }[];
};