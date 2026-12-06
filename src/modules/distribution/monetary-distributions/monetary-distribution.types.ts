import type { z } from "zod";
import type { createMonetaryDistributionSchema } from "./monetary-distribution.schema.js";

export type CreateMonetaryDistributionDto = z.infer<typeof createMonetaryDistributionSchema>;

