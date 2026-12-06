import type { z } from "zod";
import type { createProjectMonetaryAidSchema } from "./monetary-aid.schema.js";

export type CreateProjectMonetaryAidDto = z.infer<typeof createProjectMonetaryAidSchema>;
