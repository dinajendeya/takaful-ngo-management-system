import type { z } from "zod";
import type { listAuditsQuerySchema } from "./audit.schema.js";

export type ListAuditsQuery = z.infer<typeof listAuditsQuerySchema>;
