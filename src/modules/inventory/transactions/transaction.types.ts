import type { z } from "zod";
import {
  createAdjustmentSchema,
  createAllocationSchema,
  createPackingSchema,
  createTransferSchema,
  listTransactionsQuerySchema,
} from "./transaction.schema.js";
import { InventoryTransactionType } from "../../../generated/prisma/enums.js";

export type CreateTransferDto = z.infer<typeof createTransferSchema>;
export type CreateAllocationDto = z.infer<typeof createAllocationSchema>;
export type CreateAdjustmentDto = z.infer<typeof createAdjustmentSchema>;
export type CreatePackingDto = z.infer<typeof createPackingSchema>;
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
