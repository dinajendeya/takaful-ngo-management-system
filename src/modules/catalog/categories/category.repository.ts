import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { UpdateCategoryDto } from "./category.types.js";
import type { DbClient } from "../../../common/types/db-client.type.js";

const categoryStatistics = {
  _count: {
    select: {
      items: { where: { deletedAt: null } },
      parcelTemplates: true,
    },
  },
} satisfies Prisma.CategoryInclude;

export const findMany = async (skip: number, take: number) =>
  prisma.category.findMany({
    where: { deletedAt: null },
    include: categoryStatistics,
    skip,
    take,
    orderBy: { name: "asc" },
  });

export const count = async () =>
  prisma.category.count({ where: { deletedAt: null } });

export const findById = async (id: bigint, tx: DbClient = prisma) =>
  tx.category.findFirst({
    where: { id, deletedAt: null },
    include: categoryStatistics,
  });

export const update = async (id: bigint, data: UpdateCategoryDto, tx: DbClient = prisma) =>
  tx.category.update({
    where: { id },
    data: {
      ...(data.description !== undefined && { description: data.description }),
    },
    include: categoryStatistics,
  });

export const softDelete = async (id: bigint, tx: DbClient = prisma) =>
  tx.category.update({
    where: { id }, 
    data: { deletedAt: new Date() } 
  });

export const countItemsInCategory = async (categoryId: bigint, tx: DbClient = prisma) =>
  tx.item.count({ where: { categoryId } });

export const countParcelTemplatesInCategory = async (
  categoryId: bigint,
  tx: DbClient = prisma,
) => tx.parcelTemplate.count({ where: { categoryId } });