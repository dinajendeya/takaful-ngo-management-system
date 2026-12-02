import { z } from "zod";

const idString = z.string().regex(/^\d+$/, "Invalid id");

export const createDistributionSchema = z.object({
  projectId: idString,
  familyId: idString,
  parcelTemplateIds: z.array(idString).min(1, "At least one parcel must be selected"),
  notes: z.string().max(5000).optional(),
});

export const listDistributionsQuerySchema = z.object({
  projectId: idString.optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});