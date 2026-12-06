import type { z } from "zod";
import type { listProjectFundsQuerySchema } from "./fund.schema.js";

export type ListProjectFundsQuery = z.infer<typeof listProjectFundsQuerySchema>;

export type ProjectFundFilters = {
  projectId?: bigint;
  financialAccountId?: bigint;
  projectManagerId?: bigint;
};