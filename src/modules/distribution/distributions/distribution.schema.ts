import { z } from "zod";
import { idSchema } from "../../../common/schemas/common.schema.js";

export const distributionTypeSchema = z.enum(["MONETARY", "PARCEL"]);

export const listDistributionsQuerySchema = z.object({
  type: distributionTypeSchema.optional(),
  projectId: idSchema.optional(),
  distributorId: idSchema.optional(),
  branchId: idSchema.optional(),
  familyId: idSchema.optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

