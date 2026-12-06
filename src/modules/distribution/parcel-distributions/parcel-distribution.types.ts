import type { z } from "zod";
import type { createParcelDistributionSchema } from "./parcel-distribution.schema.js";

export type CreateParcelDistributionDto = z.infer<typeof createParcelDistributionSchema>;

