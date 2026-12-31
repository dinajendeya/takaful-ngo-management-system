import { prisma } from "../../lib/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import type { CreateTemplateData, UpdateTemplateData } from "./parcel.types.js";
import type { ParcelTemplateStatus } from "../../generated/prisma/enums.js";

import type { DbClient } from "../../common/types/db-client.type.js";

const includeItems = {
  category: { select: { id: true, name: true, description: true } },
  parcelItems: { include: { item: true } },
};
export type ParcelTemplateFilters = {
  search?: string;
  status?: ParcelTemplateStatus;
  categoryId?: bigint;
};

const buildWhere = (filters: ParcelTemplateFilters): Prisma.ParcelTemplateWhereInput => ({
  ...(filters.search !== undefined && { name: { contains: filters.search, mode: "insensitive" } }),
  ...(filters.status !== undefined && { status: filters.status }),
  ...(filters.categoryId !== undefined && { categoryId: filters.categoryId }),
});

export const create = async (data: CreateTemplateData, tx: DbClient = prisma) =>
  tx.parcelTemplate.create({
    data: {
      name: data.name,
      ...(data.description !== undefined && { description: data.description }),
      ...(data.status !== undefined && { status: data.status }),
      categoryId: data.categoryId,
      createdById: data.createdById,
      parcelItems: {
        create: data.items.map((i) => ({
          itemId: i.itemId,
          quantity: i.quantity,
        })),
      },
    },
    include: includeItems,
  });

export const findMany = async (filters: ParcelTemplateFilters, skip: number, take: number) =>
  prisma.parcelTemplate.findMany({
    where: buildWhere(filters),
    include: includeItems,
    skip,
    take,
    orderBy: { createdAt: "desc" },
  });

export const count = async (filters: ParcelTemplateFilters) =>
  prisma.parcelTemplate.count({ where: buildWhere(filters) });

export const findById = async (id: bigint) =>
  prisma.parcelTemplate.findUnique({
    where: { id },
    include: includeItems,
  });

export const findByName = async (name: string) =>
  prisma.parcelTemplate.findFirst({ where: { name } });

export const update = async (id: bigint, data: UpdateTemplateData, tx: DbClient = prisma) => {
  await tx.parcelTemplate.update({
    where: { id },
    data: {
      ...(data.name !== undefined && { name: data.name }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.status !== undefined && { status: data.status }),
      ...(data.categoryId !== undefined && { categoryId: data.categoryId }),
    },
  });

  if (data.items) {
    await tx.parcelItem.deleteMany({ where: { parcelTemplateId: id } });
    await tx.parcelItem.createMany({
      data: data.items.map((item) => ({
        parcelTemplateId: id,
        itemId: item.itemId,
        quantity: item.quantity,
      })),
    });
  }

  return tx.parcelTemplate.findUniqueOrThrow({
    where: { id },
    include: includeItems,
  });
};

export const archive = async (id: bigint, tx: DbClient = prisma) =>
  tx.parcelTemplate.update({
    where: { id },
    data: { status: "ARCHIVED" },
  });