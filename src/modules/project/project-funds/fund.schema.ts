import { z } from "zod";
import { idSchema } from "../../../common/schemas/common.schema.js";
import { paginationSchema } from "../../../common/schemas/pagination.schema.js";

export const listProjectFundsQuerySchema = z.object({
  projectId: idSchema.optional(),
  financialAccountId: idSchema.optional(),
}).extend(paginationSchema.shape);