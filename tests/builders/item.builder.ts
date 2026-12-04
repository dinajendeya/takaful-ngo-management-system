import { randomUUID } from "node:crypto";
import type { Prisma } from "../../src/generated/prisma/client.js";
import { CategoryType, Unit } from "../../src/generated/prisma/enums.js";
import { prisma } from "../../src/lib/prisma.js";

export type CreateTestCategoryOverrides = Partial<Prisma.CategoryUncheckedCreateInput>;
export type CreateTestItemOverrides = Partial<Omit<Prisma.ItemUncheckedCreateInput, "categoryId">>;

export const createTestCategory = (overrides: CreateTestCategoryOverrides = {}) =>
  prisma.category.create({
    data: {
      name: overrides.name ?? CategoryType.FOOD,
      ...(overrides.description !== undefined && { description: overrides.description }),
      ...(overrides.deletedAt !== undefined && { deletedAt: overrides.deletedAt }),
    },
  });

export const createTestItem = (categoryId: bigint, overrides: CreateTestItemOverrides = {}) =>
  prisma.item.create({
    data: {
      categoryId,
      name: overrides.name ?? `test-item-${randomUUID()}`,
      unit: overrides.unit ?? Unit.PIECE,
      ...(overrides.description !== undefined && { description: overrides.description }),
      ...(overrides.deletedAt !== undefined && { deletedAt: overrides.deletedAt }),
    },
  });
