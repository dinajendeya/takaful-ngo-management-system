import { describe, expect, it } from "vitest";
import { CategoryType } from "../../../../../src/generated/prisma/enums.js";
import {
  createCategorySchema,
  listCategoriesQuerySchema,
  updateCategorySchema,
} from "../../../../../src/modules/catalog/categories/category.schema.js";

describe("category schemas", () => {
  it("accepts valid create data and optional descriptions", () => {
    expect(createCategorySchema.parse({ name: CategoryType.FOOD })).toEqual({
      name: CategoryType.FOOD,
    });
    expect(createCategorySchema.safeParse({
      name: CategoryType.MEDICAL,
      description: "Medical supplies",
    })).toMatchObject({
      success: true,
      data: { name: CategoryType.MEDICAL, description: "Medical supplies" },
    });
  });

  it("rejects a missing or invalid category name", () => {
    expect(createCategorySchema.safeParse({}).success).toBe(false);
    expect(createCategorySchema.safeParse({ name: "NOT_A_CATEGORY" }).success).toBe(false);
    expect(() => createCategorySchema.parse({ name: 7 })).toThrow();
  });

  it("enforces description boundaries", () => {
    expect(createCategorySchema.safeParse({
      name: CategoryType.FOOD,
      description: "x".repeat(5000),
    }).success).toBe(true);
    expect(createCategorySchema.safeParse({
      name: CategoryType.FOOD,
      description: "x".repeat(5001),
    }).success).toBe(false);
  });

  it("strips unknown keys and coerces pagination query values", () => {
    expect(createCategorySchema.parse({
      name: CategoryType.FOOD,
      unknown: "ignored",
    })).toEqual({ name: CategoryType.FOOD });
    expect(listCategoriesQuerySchema.parse({ page: "3", limit: "25" }))
      .toMatchObject({ page: 3, limit: 25 });
  });

  it("allows partial update data and rejects invalid update fields", () => {
    expect(updateCategorySchema.parse({ description: "Updated" })).toEqual({
      description: "Updated",
    });
    expect(updateCategorySchema.safeParse({ name: "INVALID" }).success).toBe(false);
  });
});
