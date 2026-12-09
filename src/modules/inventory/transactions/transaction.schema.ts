import { z } from "zod";
import { InventoryTransactionType } from "../../../generated/prisma/enums.js";
import { idSchema } from "../../../common/schemas/common.schema.js";

const itemMovementSchema = z.object({
  itemId: idSchema,
  quantity: z.number().positive("Quantity must be greater than 0"),
});

const parcelMovementSchema = z.object({
  parcelTemplateId: idSchema,
  quantity: z.number().int().positive("Quantity must be an integer greater than 0"),
});

export const createTransactionSchema = z.object({
  transactionType: z.enum(Object.values(InventoryTransactionType) as [string, ...string[]]),
  notes: z.string().max(5000).optional(),
  
  donationId: idSchema.optional(),
  projectId: idSchema.optional(),
  sourceInventoryId: idSchema.optional(),
  destinationInventoryId: idSchema.optional(),

  items: z.array(itemMovementSchema).optional().default([]),
  parcels: z.array(parcelMovementSchema).optional().default([]),
})
// 1. Payload Content Validation
.refine((data) => data.items.length > 0 || data.parcels.length > 0, {
  message: "A transaction must contain at least one item or parcel",
  path: ["items"],
})

// 2. Required Relations Based on Type
.refine((data) => data.transactionType !== "DONATION" || !!data.donationId, {
  message: "Donation ID is required for DONATION type",
  path: ["donationId"],
})
.refine((data) => data.transactionType !== "TRANSFER" || (!!data.sourceInventoryId && !!data.destinationInventoryId), {
  message: "Both Source and Destination Inventories are required for TRANSFER",
  path: ["sourceInventoryId", "destinationInventoryId"],
})
.refine((data) => data.transactionType !== "TRANSFER" || data.sourceInventoryId !== data.destinationInventoryId, {
  message: "Source and destination inventories must be different for a transfer",
  path: ["destinationInventoryId"],
})
.refine((data) => data.transactionType !== "PROJECT_ALLOCATION" || (!!data.projectId && !!data.sourceInventoryId), {
  message: "Project and Source Inventory are required for PROJECT_ALLOCATION",
  path: ["projectId", "sourceInventoryId"],
})
.refine((data) => data.transactionType !== "PROJECT_ALLOCATION" || (data.parcels.length > 0 && data.items.length === 0), {
  message: "Project allocation transactions must contain parcels only",
  path: ["parcels"],
})
.refine((data) => data.transactionType !== "DISTRIBUTION" || (!!data.projectId && !!data.sourceInventoryId), {
  message: "Project and Source Inventory are required for DISTRIBUTION",
  path: ["projectId", "sourceInventoryId"],
})
.refine((data) => data.transactionType !== "DISTRIBUTION" || (data.parcels.length > 0 && data.items.length === 0), {
  message: "Distribution transactions must contain parcels only",
  path: ["parcels"],
})
.refine((data) => data.transactionType !== "ADJUSTMENT" || (!!data.sourceInventoryId || !!data.destinationInventoryId), {
  message: "At least one Inventory is required for ADJUSTMENT",
  path: ["sourceInventoryId", "destinationInventoryId"],
})

// 3. Forbidden Relations Based on Type
.refine((data) => data.transactionType === "DONATION" || !data.donationId, {
  message: "Donation ID is only valid for DONATION type",
  path: ["donationId"],
})
.refine((data) =>
  data.transactionType === "PROJECT_ALLOCATION"
  || data.transactionType === "DISTRIBUTION"
  || !data.projectId, {
  message: "Project ID is only valid for project allocation or distribution",
  path: ["projectId"],
})
.refine((data) => data.transactionType === "TRANSFER" || !(data.sourceInventoryId && data.destinationInventoryId), {
  message: "Source and Destination are only valid for TRANSFER type",
  path: ["sourceInventoryId", "destinationInventoryId"],
});

export const listTransactionsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  transactionType: z.enum(InventoryTransactionType).optional(),
  search: z.string().trim().min(1).max(150).optional(),
});