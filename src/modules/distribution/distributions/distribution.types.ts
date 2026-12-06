import type { z } from "zod";
import type { listDistributionsQuerySchema } from "./distribution.schema.js";

export type ListDistributionsQuery = z.infer<typeof listDistributionsQuerySchema>;

export type DistributionFilters = {
  branchId?: bigint;
  distributedById?: bigint;
  projectId?: bigint;
  projectManagerId?: bigint;
  monetaryOnly?: boolean;
  parcelOnly?: boolean;
};

export type CreateDistributionData = {
  familyId: bigint;
  branchId: bigint;
  projectId: bigint;
  projectParcelAllocationIds?: bigint[];
  projectMonetaryAidIds?: bigint[];
  distributedById: bigint;
  notes?: string;
};


