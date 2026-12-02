import type { z } from "zod";
import type { listProjectTransactionsQuerySchema } from "./transaction.schema.js";

export type ListProjectTransactionsQuery = z.infer<typeof listProjectTransactionsQuerySchema>;

export type ProjectTransactionFilters = {
  projectId?: bigint;
  currency?: string;
};