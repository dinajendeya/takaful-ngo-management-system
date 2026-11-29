import type { z } from "zod";
import type { createDonationSchema, receiveFinancialSchema, receiveInventorySchema } from "./donation.schema.js";

export type CreateDonationDto = z.infer<typeof createDonationSchema>;
export type ReceiveFinancialDto = z.infer<typeof receiveFinancialSchema>;
export type ReceiveInventoryDto = z.infer<typeof receiveInventorySchema>;

export type CreateDonationData = {
  donorId: bigint;
  projectId?: bigint;
  note?: string;
  monetary?: { amount: number; donorAccountId: bigint };
  items?: { itemId: bigint; quantity: number }[];
  parcels?: { parcelTemplateId: bigint; quantity: number }[];
};