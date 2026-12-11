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

const movementFields = {
  notes: z.string().max(5000).optional(),
  items: z.array(itemMovementSchema).optional().default([]),
  parcels: z.array(parcelMovementSchema).optional().default([]),
};

const hasMovements = (data: { items: unknown[]; parcels: unknown[] }) =>
  data.items.length > 0 || data.parcels.length > 0;

export const createTransferSchema = z.object({
  ...movementFields,
  sourceInventoryId: idSchema,
  destinationInventoryId: idSchema,
})
  .refine((data) => data.sourceInventoryId !== data.destinationInventoryId, {
    message: "Source and destination inventories must be different for a transfer",
    path: ["destinationInventoryId"],
  })
  .refine(hasMovements, {
    message: "A transaction must contain at least one item or parcel",
    path: ["items"],
  });

export const createAllocationSchema = z.object({
  ...movementFields,
  sourceInventoryId: idSchema,
  destinationInventoryId: idSchema.optional(),
  projectId: idSchema,
}).refine((data) => data.items.length === 0 && data.parcels.length > 0, {
  message: "Project allocation transactions must contain parcels only",
  path: ["parcels"],
});

export const createAdjustmentSchema = z.object({
  ...movementFields,
  destinationInventoryId: idSchema,
}).refine(hasMovements, {
  message: "A transaction must contain at least one item or parcel",
  path: ["items"],
});

export const createPackingSchema = z.object({
  inventoryId: idSchema,
  parcelTemplateId: idSchema,
  quantityToPack: z.number().int().positive("Quantity to pack must be a positive integer"),
  notes: z.string().max(5000).optional(),
});

export const listTransactionsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  transactionType: z.enum(InventoryTransactionType).optional(),
  search: z.string().trim().min(1).max(150).optional(),
});
