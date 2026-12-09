import type { z } from "zod";
import type {
  distributionTypeSchema,
  listDistributionsQuerySchema,
} from "./distribution.schema.js";

export type ListDistributionsQuery = z.infer<typeof listDistributionsQuerySchema>;
export type DistributionType = z.infer<typeof distributionTypeSchema>;

export type CreateDistributionData = {
  familyId: bigint;
  branchId: bigint;
  projectId: bigint;
  projectParcelAllocationIds?: bigint[];
  projectMonetaryAidIds?: bigint[];
  distributedById: bigint;
  notes?: string;
};


