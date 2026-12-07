import { prisma } from "../../../../lib/prisma.js";
import type { Prisma } from "../../../../generated/prisma/client.js";
import type { CreateCategoryDto, UpdateCategoryDto } from "./category.types.js";

type DbClient = Prisma.TransactionClient | typeof prisma;
export type CategoryFilters = Record<string, never>;

export const create = async (data: CreateCategoryDto, tx: DbClient = prisma) =>
  tx.category.create({
    data: {
      name: data.name,
      ...(data.description !== undefined && { description: data.description }),
    },
  });

export const findMany = async (_filters: CategoryFilters, skip: number, take: number) =>
  prisma.category.findMany({ 
    where: { deletedAt: null },
    skip,
    take,
    orderBy: { name: "asc" } 
  });

export const count = async (_filters: CategoryFilters) =>
  prisma.category.count({ where: { deletedAt: null } });

export const findById = async (id: bigint, tx: DbClient = prisma) =>
  tx.category.findUnique({ where: { id } });

export const findByName = async (name: Prisma.CategoryCreateInput["name"]) =>
  prisma.category.findFirst({ 
    where: { name, deletedAt: null } 
  });

export const update = async (id: bigint, data: UpdateCategoryDto, tx: DbClient = prisma) =>
  tx.category.update({
    where: { id },
    data: {
      ...(data.name !== undefined && { name: data.name }),
      ...(data.description !== undefined && { description: data.description }),
    },
  });

export const softDelete = async (id: bigint, tx: DbClient = prisma) =>
  tx.category.update({
    where: { id }, 
    data: { deletedAt: new Date() } 
  });

export const countItemsInCategory = async (categoryId: bigint, tx: DbClient = prisma) =>
  tx.item.count({
    where: { categoryId, deletedAt: null } 
  });