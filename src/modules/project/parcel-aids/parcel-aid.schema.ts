import { z } from "zod";
import { idSchema } from "../../../common/schemas/common.schema.js";

export const projectParcelParamsSchema = z.object({
  projectId: idSchema,
  parcelTemplateId: idSchema,
});

export const projectParcelsParamsSchema = z.object({ projectId: idSchema });

