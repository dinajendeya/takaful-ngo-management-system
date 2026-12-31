import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { CreateDonationData } from "./donation.types.js";
import type { DonationFilters } from "./donation.types.js";

import type { DbClient } from "../../../common/types/db-client.type.js";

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

const buildWhere = (filters: DonationFilters): Prisma.DonationWhereInput => ({
  ...(filters.donorId !== undefined && { donorId: filters.donorId }),
  ...(filters.status !== undefined && { status: filters.status }),
  ...(filters.search !== undefined && { note: { contains: filters.search, mode: "insensitive" } }),
  ...(filters.inventoryOnly && {
    OR: [
      { pledgedItems: { some: {} } },
      { pledgedParcels: { some: {} } },
    ],
  }),
  ...(filters.financialOnly && { monetary: { isNot: null } }),
});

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

export const findMany = async (filters: DonationFilters, skip: number, take: number) =>
  prisma.donation.findMany({
    where: buildWhere(filters),
    include: includeRelations,
    orderBy: { createdAt: "desc" },
    skip,
    take,
  });

export const findManyForInventory = async (filters: DonationFilters, skip: number, take: number) =>
  prisma.donation.findMany({
    where: buildWhere({ ...filters, inventoryOnly: true }),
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
    skip,
    take,
  });

export const findManyForFinancial = async (filters: DonationFilters, skip: number, take: number) =>
  prisma.donation.findMany({
    where: buildWhere({ ...filters, financialOnly: true }),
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
    skip,
    take,
  });

export const count = async (filters: DonationFilters) =>
  prisma.donation.count({ where: buildWhere(filters) });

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
