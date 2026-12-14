import { z } from "zod";
import { idSchema } from "../../common/schemas/common.schema.js";
import { paginationSchema } from "../../common/schemas/pagination.schema.js";
import { AuditAction, AuditEntityType } from "../../generated/prisma/enums.js";

export const listAuditsQuerySchema = paginationSchema.extend({
  action: z.enum(AuditAction).optional(),
  entityType: z.enum(AuditEntityType).optional(),
  userId: idSchema.optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  branchId: idSchema.optional(),
  projectId: idSchema.optional(),
});
