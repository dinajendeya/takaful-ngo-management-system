import type { z } from "zod";
import type { createTransactionSchema, listTransactionsQuerySchema } from "./transaction.schema.js";
import { InventoryTransactionType } from "../../../generated/prisma/enums.js";
export type CreateTransactionDto = z.infer<typeof createTransactionSchema>;
export type ListTransactionsQuery = z.infer<typeof listTransactionsQuerySchema>;

export type CreateTransactionData = {
  transactionType: InventoryTransactionType;
  notes?: string;
  donationId?: bigint;
  projectId?: bigint;
  sourceInventoryId?: bigint;
  destinationInventoryId?: bigint;
  createdById: bigint;
  items: { itemId: bigint; quantity: number }[];
  parcels: { parcelTemplateId: bigint; quantity: number }[];
};