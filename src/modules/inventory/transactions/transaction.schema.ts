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
  transactionType: z.enum(InventoryTransactionType),
  notes: z.string().max(5000).optional(),
  
  // Explicit Relations
  donationId: idSchema.optional(),
  projectId: idSchema.optional(),
  sourceInventoryId: idSchema.optional(),
  destinationInventoryId: idSchema.optional(),

  // Payload
  items: z.array(itemMovementSchema).optional().default([]),
  parcels: z.array(parcelMovementSchema).optional().default([]),
}).refine(
  (data) => data.items.length > 0 || data.parcels.length > 0,
  { message: "A transaction must contain at least one item or parcel" }
);