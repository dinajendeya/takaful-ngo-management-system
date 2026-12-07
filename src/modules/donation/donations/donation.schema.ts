import { z } from "zod";
import {
  idParamsSchema as commonIdParamsSchema,
  idSchema,
} from "../../../common/schemas/common.schema.js";

export const idParamsSchema = commonIdParamsSchema;
export const donorIdParamsSchema = z.object({ donorId: idSchema });
import { DonationStatus } from "../../../generated/prisma/enums.js";

export const createDonationSchema = z.object({
  projectId: idSchema.optional(),
  note: z.string().max(5000).optional(),

  monetary: z.object({
    amount: z.number().positive("Amount must be greater than 0"),
    donorAccountId: idSchema,
  }).optional(),

  items: z.array(z.object({
    itemId: idSchema,
    quantity: z.number().positive("Quantity must be greater than 0"),
  })).optional(),

  parcels: z.array(z.object({
    parcelTemplateId: idSchema,
    quantity: z.number().int().positive("Quantity must be an integer greater than 0"),
  })).optional(),
})
.refine(
  (data) => data.monetary || data.items?.length || data.parcels?.length,
  { message: "A donation must include money, items, or parcels" }
);

export const receiveFinancialSchema = z.object({
  destinationAccountId: idSchema,
});

export const receiveInventorySchema = z.object({
  destinationInventoryId: idSchema,
  projectId: idSchema.optional(),
});

export const listDonationsQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  status: z.enum(DonationStatus).optional(),
  search: z.string().trim().min(1).max(5000).optional(),
});
