import type { Prisma } from "../../../generated/prisma/client.js";
import * as distributionRepository from "../distributions/distribution.repository.js";
import * as parcelAidRepository from "../../project/parcel-aids/parcel-aid.repository.js";

export const withTransaction = distributionRepository.withTransaction;
export const createDistribution = distributionRepository.create;
export const findById = distributionRepository.findById;

export const findProjectForDistribution = async (
  projectId: bigint,
  tx: Prisma.TransactionClient,
) =>
  tx.project.findUnique({
    where: { id: projectId },
    select: { id: true, status: true },
  });

export const lockDistributionRows = parcelAidRepository.lockDistributionRows;
export const findParcel = parcelAidRepository.findParcel;
export const findParcelsForDistribution = parcelAidRepository.findParcelsForDistribution;
export const findExistingReceipt = parcelAidRepository.findExistingReceipt;
export const decrementInventoryStock = parcelAidRepository.decrementInventoryStock;
export const decrementAllocation = parcelAidRepository.decrementAllocation;
export const recalculateParcelStatus = parcelAidRepository.recalculateParcelStatus;
export const findProjectParcels = parcelAidRepository.findProjectParcels;
export const findInventoryStocks = parcelAidRepository.findInventoryStocks;
export const findStatuses = parcelAidRepository.findStatuses;
export const evaluateProjectStatus = parcelAidRepository.evaluateProjectStatus;
export const setProjectStatus = parcelAidRepository.setProjectStatus;

