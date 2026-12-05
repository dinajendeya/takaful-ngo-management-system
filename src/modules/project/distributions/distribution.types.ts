import type { z } from "zod";
import type { createDistributionSchema, listDistributionsQuerySchema } from "./distribution.schema.js";

export type CreateDistributionDto = z.infer<typeof createDistributionSchema>;
export type ListDistributionsQuery = z.infer<typeof listDistributionsQuerySchema>;

export type DistributionFilters = {
  branchId?: bigint;
  projectId?: bigint;
};

export type CreateDistributionData = {
  familyId: bigint;
  branchId: bigint;
  projectId: bigint;
  projectParcelAllocationIds: bigint[];
  distributedById: bigint;
  notes?: string;
};
