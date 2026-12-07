import { z } from "zod";
import { idSchema } from "../../../common/schemas/common.schema.js";

export const projectParcelParamsSchema = z.object({
  projectId: idSchema,
  parcelTemplateId: idSchema,
});

export const projectParcelsParamsSchema = z.object({ projectId: idSchema });

export const projectParcelAidParamsSchema = z.object({
  projectId: idSchema,
  aidId: idSchema,
});

export const createParcelAidSchema = z.object({
  parcelTemplateId: idSchema,
  targetQuantity: z.number().int().min(0),
});

export const updateParcelAidSchema = z.object({
  parcelTemplateId: idSchema.optional(),
  targetQuantity: z.number().int().min(0).optional(),
}).refine((data) => Object.keys(data).length > 0, {
  message: "At least one field must be provided",
});

