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

export const findMany = async (donorId?: bigint, status?: DonationStatus) =>
  prisma.donation.findMany({
    where: {
      ...(donorId !== undefined && { donorId }),
      ...(status !== undefined && { status: status }),
    },
    include: includeRelations,
    orderBy: { createdAt: "desc" },
  });

export const findById = async (id: bigint) =>
  prisma.donation.findUnique({
    where: { id },
    include: includeRelations,
  });