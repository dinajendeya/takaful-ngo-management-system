import type { z } from "zod";
import type {
  createProjectMonetaryAidSchema,
  projectMonetaryAidParamsSchema,
  updateProjectMonetaryAidSchema,
} from "./monetary-aid.schema.js";

export type CreateProjectMonetaryAidDto = z.infer<typeof createProjectMonetaryAidSchema>;
export type UpdateProjectMonetaryAidDto = z.infer<typeof updateProjectMonetaryAidSchema>;
export type ProjectMonetaryAidParams = z.infer<typeof projectMonetaryAidParamsSchema>;
