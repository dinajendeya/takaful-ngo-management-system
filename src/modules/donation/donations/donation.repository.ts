import { prisma } from "../../../lib/prisma.js";
import type { CreateDonationData } from "./donation.types.js";
import type { DonationStatus } from "../../../generated/prisma/enums.js";
const includeRelations = {
  donor: { select: { id: true, name: true, email: true } },
  project: { select: { id: true, name: true } },
  monetary: true,
  pledgedItems: { include: { item: true } },
  pledgedParcels: { include: { parcelTemplate: true } },
  inventoryTransactions: true,
  financialTransactions: true,
};

export const create = async (data: CreateDonationData) =>
  prisma.donation.create({
    data: {
      donorId: data.donorId,
      ...(data.projectId && { projectId: data.projectId }),
      ...(data.note && { note: data.note }),
      
      // Nested creation based on provided details
      ...(data.monetary && {
        monetary: { 
          create: { 
            amount: data.monetary.amount, 
            currency: data.monetary.currency 
          } 
        }
      }),
      ...(data.items && {
        pledgedItems: { 
          create: data.items.map(i => ({ 
            itemId: i.itemId, 
            quantity: i.quantity 
          })) 
        }
      }),
      ...(data.parcels && {
        pledgedParcels: { 
          create: data.parcels.map(p => ({ 
            parcelTemplateId: p.parcelTemplateId, 
            quantity: p.quantity 
          })) 
        }
      }),
    },
    include: includeRelations,
  });

// 2. Donor View (Full details)
export const findMany = async (donorId?: bigint, status?: DonationStatus) =>
  prisma.donation.findMany({
    where: { ...(donorId !== undefined && { donorId }), ...(status && { status }) },
    include: {
      project: true,
      monetary: true,
      pledgedItems: { include: { item: true } },
      pledgedParcels: { include: { parcelTemplate: true } },
    },
    orderBy: { createdAt: "desc" },
  });

// 3. Inventory Manager View (Hides Monetary Amount)
export const findManyForInventory = async (status?: DonationStatus) =>
  prisma.donation.findMany({
    where: {
      status: status,
      // Only return donations that have items or parcels pledged
      OR: [
        { pledgedItems: { some: {} } },
        { pledgedParcels: { some: {} } },
      ],
    },
    select: {
      id: true,
      note: true,
      status: true,
      createdAt: true,
      donor: { select: { name: true } },
      project: { select: { name: true } },
      // DO NOT INCLUDE monetary
      pledgedItems: { include: { item: true } },
      pledgedParcels: { include: { parcelTemplate: true } },
      inventoryTransactions: true,
    },
    orderBy: { createdAt: "desc" },
  });

// 4. Finance Manager View (Hides Items/Parcels)
export const findManyForFinancial = async (status?: DonationStatus) =>
  prisma.donation.findMany({
    where: {
      status: status || "PENDING",
      // Only return donations that have money pledged
      monetary: { isNot: null },
    },
    select: {
      id: true,
      note: true,
      status: true,
      createdAt: true,
      donor: { select: { name: true } },
      project: { select: { name: true } },
      monetary: true,
      // DO NOT INCLUDE pledgedItems or pledgedParcels
      financialTransaction: true,
    },
    orderBy: { createdAt: "desc" },
  });

// 5. Single Donation Detail
export const findById = async (id: bigint) =>
  prisma.donation.findUnique({
    where: { id },
    include: {
      status: true,
      donor: true,
      project: true,
      note: true,
      monetary: true,
      pledgedItems: { include: { item: true } },
      pledgedParcels: { include: { parcelTemplate: true } },
      inventoryTransactions: { include: { items: true, parcels: true } },
      financialTransaction: true,
    },
  });