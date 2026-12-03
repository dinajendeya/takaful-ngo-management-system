import type { z } from "zod";
import type { createProjectSchema, listProjectsQuerySchema, updateProjectSchema } from "./project.schema.js";
import type { ProjectStatus } from "../../../generated/prisma/enums.js";

export type CreateProjectDto = z.infer<typeof createProjectSchema>;
export type UpdateProjectDto = z.infer<typeof updateProjectSchema>;
export type ListProjectsQuery = z.infer<typeof listProjectsQuerySchema>;

export type ProjectFilters = {
  search?: string;
  status?: ProjectStatus;
};

export type CreateProjectData = {
  name: string;
  description?: string;
  startDate: Date;
  endDate?: Date;
  projectManagerId?: bigint | null;
  createdById: bigint;
  parcels: { parcelTemplateId: bigint; targetQuantity: number; availableQuantity: number }[];
};

export type UpdateProjectData = {
  name?: string;
  description?: string;
  startDate?: Date;
  endDate?: Date;
  status?: ProjectStatus;
  projectManagerId?: bigint | null;
  parcels?: { parcelTemplateId: bigint; targetQuantity: number; availableQuantity: number }[];
};