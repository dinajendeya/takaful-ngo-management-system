import { parseId } from "../../../common/utils/parseId.js";
import * as transactionRepository from "./transaction.repository.js";
import * as inventoryRepository from "../inventories/inventory.repository.js";
import * as donationRepository from "../../donation/donations/donation.repository.js";
import type { CreateTransactionDto } from "./transaction.types.js";

const validatePayload = (data: CreateTransactionDto) => {
  const { transactionType, sourceInventoryId, destinationInventoryId, donationId, projectId } = data;

  if (transactionType === "DONATION" && !donationId) throw new Error("Donation ID is required for DONATION type");
  if (transactionType === "TRANSFER" && (!sourceInventoryId || !destinationInventoryId)) throw new Error("Both Source and Destination Inventories are required for TRANSFER");
  if (transactionType === "PROJECT_ALLOCATION" && (!projectId || !sourceInventoryId)) throw new Error("Project and Source Inventory are required for PROJECT_ALLOCATION");
  if (transactionType === "ADJUSTMENT" && !sourceInventoryId && !destinationInventoryId) throw new Error("At least one Inventory is required for ADJUSTMENT");
  
  if (transactionType !== "DONATION" && donationId) throw new Error("Donation ID is only valid for DONATION type");
  if (transactionType !== "PROJECT_ALLOCATION" && projectId) throw new Error("Project ID is only valid for PROJECT_ALLOCATION type");
  if (transactionType !== "TRANSFER" && sourceInventoryId && destinationInventoryId) throw new Error("Source and Destination are only valid for TRANSFER type");
};

export const create = async (data: CreateTransactionDto, createdById: string) => {
  validatePayload(data);

  // 1. Verify Inventories exist
  if (data.sourceInventoryId && !(await inventoryRepository.findById(parseId(data.sourceInventoryId)))) {
    throw new Error("Source inventory not found");
  }
  if (data.destinationInventoryId && !(await inventoryRepository.findById(parseId(data.destinationInventoryId)))) {
    throw new Error("Destination inventory not found");
  }

  // 2. Prevent double-processing donations
  if (data.donationId) {
    const donation = await donationRepository.findById(parseId(data.donationId));
    if (!donation) throw new Error("Donation not found");
    if (donation.status === "RECEIVED") throw new Error("This donation has already been processed into inventory");
  }

  // 3. Verify enough stock exists in source
  if (data.sourceInventoryId) {
    for (const item of data.items) {
      const stock = await inventoryRepository.getInventoryItem(parseId(data.sourceInventoryId), parseId(item.itemId));
      if (!stock || Number(stock.quantity) < item.quantity) {
        throw new Error(`Insufficient stock for item ID ${item.itemId}`);
      }
    }
    for (const parcel of data.parcels) {
      const stock = await inventoryRepository.getInventoryParcel(parseId(data.sourceInventoryId), parseId(parcel.parcelTemplateId));
      if (!stock || stock.quantity < parcel.quantity) {
        throw new Error(`Insufficient stock for parcel ID ${parcel.parcelTemplateId}`);
      }
    }
  }

  // 4. Execute Transaction
  return transactionRepository.execute({
    transactionType: data.transactionType as any,
    ...(data.notes && { notes: data.notes }),
    ...(data.donationId && { donationId: parseId(data.donationId) }),
    ...(data.projectId && { projectId: parseId(data.projectId) }),
    ...(data.sourceInventoryId && { sourceInventoryId: parseId(data.sourceInventoryId) }),
    ...(data.destinationInventoryId && { destinationInventoryId: parseId(data.destinationInventoryId) }),
    createdById: parseId(createdById),
    items: data.items.map((i) => ({ itemId: parseId(i.itemId), quantity: i.quantity })),
    parcels: data.parcels.map((p) => ({ parcelTemplateId: parseId(p.parcelTemplateId), quantity: p.quantity })),
  });
};

export const list = async () => {
  return transactionRepository.findMany();
};

export const getById = async (id: string) => {
  const transaction = await transactionRepository.findById(parseId(id));
  if (!transaction) throw new Error("Inventory Transaction not found");
  return transaction;
};