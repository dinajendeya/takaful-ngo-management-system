import { z } from "zod";
import { idParamsSchema, idSchema } from "../../../common/schemas/common.schema.js";
import { paginationSchema } from "../../../common/schemas/pagination.schema.js";

export const projectFundParamsSchema = idParamsSchema;

export const listProjectFundsQuerySchema = z.object({
  projectId: idSchema.optional(),
  financialAccountId: idSchema.optional(),
}).extend(paginationSchema.shape);