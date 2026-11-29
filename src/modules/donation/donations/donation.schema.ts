import { z } from "zod";
import { idSchema } from "../../../common/schemas/common.schema.js";

export const createDonationSchema = z.object({
  projectId: idSchema.optional(),
  note: z.string().max(5000).optional(),

  // For MONETARY
  monetary: z.object({
    amount: z.number().positive("Amount must be greater than 0"),
    currency: z.string().length(3, "Currency must be a 3-letter code"),
  }).optional(),

  // For ITEM
  items: z.array(z.object({
    itemId: idSchema,
    quantity: z.number().positive("Quantity must be greater than 0"),
  })).optional(),

  // For PARCEL
  parcels: z.array(z.object({
    parcelTemplateId: idSchema,
    quantity: z.number().int().positive("Quantity must be an integer greater than 0"),
  })).optional(),
})
.refine(
  (data) => data.monetary || data.items?.length || data.parcels?.length,
  { message: "A donation must include money, items, or parcels" }
);