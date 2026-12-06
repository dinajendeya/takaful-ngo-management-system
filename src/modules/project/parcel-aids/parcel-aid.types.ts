import type { z } from "zod";
import type { ProjectParcelStatus, ProjectStatus } from "../../../generated/prisma/enums.js";
import type {
  createParcelAidSchema,
  projectParcelAidParamsSchema,
  projectParcelParamsSchema,
  projectParcelsParamsSchema,
  updateParcelAidSchema,
} from "./parcel-aid.schema.js";

export type ProjectParcelParams = z.infer<typeof projectParcelParamsSchema>;
export type ProjectParcelsParams = z.infer<typeof projectParcelsParamsSchema>;
export type ProjectParcelAidParams = z.infer<typeof projectParcelAidParamsSchema>;
export type CreateParcelAidDto = z.infer<typeof createParcelAidSchema>;
export type UpdateParcelAidDto = z.infer<typeof updateParcelAidSchema>;

export type ProjectParcelTargetInput = {
  parcelTemplateId: bigint;
  targetQuantity: number;
};

export type ProjectParcelTargetStatus = ProjectParcelStatus;
export type ProjectParcelAggregateStatus = ProjectStatus;

