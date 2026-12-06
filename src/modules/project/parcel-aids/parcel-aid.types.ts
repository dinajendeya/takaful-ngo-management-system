import type { z } from "zod";
import type { ProjectParcelStatus, ProjectStatus } from "../../../generated/prisma/enums.js";
import type { projectParcelParamsSchema, projectParcelsParamsSchema } from "./parcel-aid.schema.js";

export type ProjectParcelParams = z.infer<typeof projectParcelParamsSchema>;
export type ProjectParcelsParams = z.infer<typeof projectParcelsParamsSchema>;

export type ProjectParcelTargetInput = {
  parcelTemplateId: bigint;
  targetQuantity: number;
};

export type ProjectParcelTargetStatus = ProjectParcelStatus;
export type ProjectParcelAggregateStatus = ProjectStatus;

