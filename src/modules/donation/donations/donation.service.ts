import { parseId } from "../../../common/utils/parseId.js";
import * as donationRepository from "./donation.repository.js";
import * as projectRepository from "../../project/projects/project.repository.js";
import * as itemRepository from "../../catalog/items/item.repository.js";
import * as templateRepository from "../../parcel/templates/template.repository.js";
import type { CreateDonationDto, CreateDonationData } from "./donation.types.js";
import type { DonationStatus } from "../../../generated/prisma/enums.js";

const validatePayload = async (data: CreateDonationDto) => {
  if (data.projectId && !(await projectRepository.findById(parseId(data.projectId)))) {
    throw new Error("Project not found");
  }
  if (data.items) {
    for (const i of data.items) {
      if (!(await itemRepository.findById(parseId(i.itemId)))) {
        throw new Error(`Item ID ${i.itemId} not found`);
      }
    }
  }
  if (data.parcels) {
    for (const p of data.parcels) {
      if (!(await templateRepository.findById(parseId(p.parcelTemplateId)))) {
        throw new Error(`Parcel Template ID ${p.parcelTemplateId} not found`);
      }
    }
  }
};

export const create = async (data: CreateDonationDto, donorId: string) => {
  await validatePayload(data);

  const createData: CreateDonationData = {
    donorId: parseId(donorId),
    ...(data.projectId && { projectId: parseId(data.projectId) }),
    ...(data.note && { note: data.note }),
    ...(data.monetary && { monetary: data.monetary }),
    ...(data.items && { items: data.items.map(i => ({ itemId: parseId(i.itemId), quantity: i.quantity })) }),
    ...(data.parcels && { parcels: data.parcels.map(p => ({ parcelTemplateId: parseId(p.parcelTemplateId), quantity: p.quantity })) }),
  };
  return donationRepository.create(createData);
};

// 2. Visibility Logic
// all donations for a specific donor (Donor or Admin view)
export const listOneDonorDonations = async (donorId: string, status?: DonationStatus) => {
  return donationRepository.findMany(parseId(donorId), status);
};

export const listInventoryDonations = async (status?: DonationStatus) => {
  // Only returns donations that HAVE items or parcels
  return donationRepository.findManyForInventory(status);
};

export const listFinancialDonations = async (status?: DonationStatus) => {
  // Only returns donations that HAVE a monetary pledge
  return donationRepository.findManyForFinancial(status);
};

export const listAllDonations = async (status?: DonationStatus) => {
  // Admin only - returns everything
  return donationRepository.findMany(undefined, status);
};

export const getById = async (id: string) => {
  const donation = await donationRepository.findById(parseId(id));
  if (!donation) throw new Error("Donation not found");
  return donation;
};