import { z } from "zod";
import { ProjectStatus } from "../../../generated/prisma/enums.js";
import { idParamsSchema, idSchema } from "../../../common/schemas/common.schema.js";
import { paginationSchema } from "../../../common/schemas/pagination.schema.js";

export const projectParamsSchema = idParamsSchema;

export const createProjectSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(5000).optional(),
  startDate: z.coerce.date(),
  endDate: z.coerce.date().optional(),
  projectManagerId: idSchema.nullable().optional(),
});

export const updateProjectSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(5000).optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  status: z.enum(ProjectStatus).optional(),
  projectManagerId: idSchema.nullable().optional(),
});

export const listProjectsQuerySchema = z.object({
  search: z.string().optional(),
  status: z.enum(ProjectStatus).optional(),
}).extend(paginationSchema.shape);