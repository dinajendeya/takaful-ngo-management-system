import type { z } from "zod";
import type { createDonationSchema } from "./donation.schema.js";

export type CreateDonationDto = z.infer<typeof createDonationSchema>;

export type CreateDonationData = {
  donorId: bigint;
  projectId?: bigint;
  note?: string;
  monetary?: { amount: number; currency: string };
  items?: { itemId: bigint; quantity: number }[];
  parcels?: { parcelTemplateId: bigint; quantity: number }[];
};