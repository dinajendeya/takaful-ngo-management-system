import { z } from "zod";
import { ProjectStatus } from "../../../generated/prisma/enums.js";
import { idSchema } from "../../../common/schemas/common.schema.js";

const projectParcelSchema = z.object({
  parcelTemplateId: idSchema,
  targetQuantity: z.number().int().min(0),
});

export const createProjectSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(5000).optional(),
  startDate: z.coerce.date(),
  endDate: z.coerce.date().optional(),
  projectManagerId: idSchema.nullable().optional(),
  parcels: z.array(projectParcelSchema).min(1, "A project must have at least one parcel target"),
});

export const updateProjectSchema = z.object({
  name: z.string().min(1).max(200).optional(),
  description: z.string().max(5000).optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
  status: z.enum(ProjectStatus).optional(),
  projectManagerId: idSchema.nullable().optional(),
  parcels: z.array(projectParcelSchema).optional(),
});

export const listProjectsQuerySchema = z.object({
  search: z.string().optional(),
  status: z.enum(ProjectStatus).optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});