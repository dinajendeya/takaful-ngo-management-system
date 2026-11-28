import type { z } from "zod";
import type { createTransactionSchema } from "./transaction.schema.js";
import { InventoryTransactionType } from "../../../generated/prisma/enums.js";
export type CreateTransactionDto = z.infer<typeof createTransactionSchema>;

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