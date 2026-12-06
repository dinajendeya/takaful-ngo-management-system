import type { z } from "zod";
import type { listProjectFundsQuerySchema, projectFundParamsSchema } from "./fund.schema.js";

export type ListProjectFundsQuery = z.infer<typeof listProjectFundsQuerySchema>;
export type ProjectFundParams = z.infer<typeof projectFundParamsSchema>;

export type ProjectFundFilters = {
  projectId?: bigint;
  financialAccountId?: bigint;
  projectManagerId?: bigint;
};