import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { CreateDonationData } from "./donation.types.js";
import type { DonationStatus } from "../../../generated/prisma/enums.js";

type DbClient = Prisma.TransactionClient | typeof prisma;

const monetaryWithAccount = { include: { donorAccount: true } } as const;
const includeRelations = {
  donor: { select: { id: true, name: true, email: true } },
  project: { select: { id: true, name: true } },
  monetary: monetaryWithAccount,
  pledgedItems: { include: { item: true } },
  pledgedParcels: { include: { parcelTemplate: true } },
  inventoryTransactions: true,
  financialTransaction: true,
};

export const create = async (data: CreateDonationData, db: DbClient = prisma) =>
  db.donation.create({
    data: {
      donorId: data.donorId,
      ...(data.projectId !== undefined && { projectId: data.projectId }),
      ...(data.note !== undefined && { note: data.note }),
      ...(data.monetary && {
        monetary: {
          create: {
            amount: data.monetary.amount,
            donorAccountId: data.monetary.donorAccountId,
          },
        },
      }),
      ...(data.items && {
        pledgedItems: {
          create: data.items.map((item) => ({
            itemId: item.itemId,
            quantity: item.quantity,
          })),
        },
      }),
      ...(data.parcels && {
        pledgedParcels: {
          create: data.parcels.map((parcel) => ({
            parcelTemplateId: parcel.parcelTemplateId,
            quantity: parcel.quantity,
          })),
        },
      }),
    },
    include: includeRelations,
  });

export const findMany = async (donorId?: bigint, status?: DonationStatus) =>
  prisma.donation.findMany({
    where: {
      ...(donorId !== undefined && { donorId }),
      ...(status !== undefined && { status }),
    },
    include: includeRelations,
    orderBy: { createdAt: "desc" },
  });

export const findManyForInventory = async (status?: DonationStatus) =>
  prisma.donation.findMany({
    where: {
      ...(status !== undefined && { status }),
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
      pledgedItems: { include: { item: true } },
      pledgedParcels: { include: { parcelTemplate: true } },
      inventoryTransactions: true,
    },
    orderBy: { createdAt: "desc" },
  });

export const findManyForFinancial = async (status?: DonationStatus) =>
  prisma.donation.findMany({
    where: {
      ...(status !== undefined ? { status } : {}),
      monetary: { isNot: null },
    },
    select: {
      id: true,
      note: true,
      status: true,
      createdAt: true,
      donor: { select: { name: true } },
      project: { select: { name: true } },
      monetary: monetaryWithAccount,
      financialTransaction: true,
    },
    orderBy: { createdAt: "desc" },
  });

export const findById = async (id: bigint, db: DbClient = prisma) =>
  db.donation.findUnique({
    where: { id },
    include: {
      ...includeRelations,
      inventoryTransactions: { include: { items: true, parcels: true } },
    },
  });

export const findByIdForInventory = async (id: bigint, db: DbClient = prisma) =>
  db.donation.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      createdAt: true,
      receivedAt: true,
      note: true,
      donor: { select: { name: true } },
      project: { select: { name: true } },
      pledgedItems: { include: { item: true } },
      pledgedParcels: { include: { parcelTemplate: true } },
      inventoryTransactions: { include: { items: true, parcels: true } },
    },
  });
