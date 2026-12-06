import type { z } from "zod";
import type {
  createDistributionSchema,
  createMonetaryDistributionSchema,
  listDistributionsQuerySchema,
} from "./distribution.schema.js";

export type CreateDistributionDto = z.infer<typeof createDistributionSchema>;
export type CreateMonetaryDistributionDto = z.infer<typeof createMonetaryDistributionSchema>;
export type ListDistributionsQuery = z.infer<typeof listDistributionsQuerySchema>;

export type DistributionFilters = {
  branchId?: bigint;
  distributedById?: bigint;
  projectId?: bigint;
  projectManagerId?: bigint;
  monetaryOnly?: boolean;
  inventoryOnly?: boolean;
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
