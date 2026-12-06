import type { z } from "zod";
import type { createDonationSchema, donorIdParamsSchema, idParamsSchema, listDonationsQuerySchema, receiveFinancialSchema, receiveInventorySchema } from "./donation.schema.js";
import type { DonationStatus } from "../../../generated/prisma/enums.js";

export type CreateDonationDto = z.infer<typeof createDonationSchema>;
export type ReceiveFinancialDto = z.infer<typeof receiveFinancialSchema>;
export type ReceiveInventoryDto = z.infer<typeof receiveInventorySchema>;
export type ListDonationsQuery = z.infer<typeof listDonationsQuerySchema>;
export type DonationIdParams = z.infer<typeof idParamsSchema>;
export type DonorIdParams = z.infer<typeof donorIdParamsSchema>;

export type DonationFilters = {
  donorId?: bigint;
  status?: DonationStatus;
  search?: string;
  inventoryOnly?: boolean;
  financialOnly?: boolean;
};

export type CreateDonationData = {
  donorId: bigint;
  projectId?: bigint;
  note?: string;
  monetary?: { amount: number; donorAccountId: bigint };
  items?: { itemId: bigint; quantity: number }[];
  parcels?: { parcelTemplateId: bigint; quantity: number }[];
};