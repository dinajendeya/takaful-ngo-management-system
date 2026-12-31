import { describe, expect, it } from "vitest";
import {
  listCategoriesQuerySchema,
  updateCategorySchema,
} from "../../../../../src/modules/catalog/categories/category.schema.js";

describe("category schemas", () => {
  it("allows description updates and rejects unsupported fields", () => {
    expect(updateCategorySchema.parse({ description: "Updated" })).toEqual({
      description: "Updated",
    });
    expect(updateCategorySchema.safeParse({ name: "FOOD" }).success).toBe(false);
    expect(updateCategorySchema.safeParse({ description: "x".repeat(5001) }).success).toBe(false);
  });

  it("coerces pagination query values", () => {
    expect(listCategoriesQuerySchema.parse({ page: "3", limit: "25" }))
      .toMatchObject({ page: 3, limit: 25 });
  });
});
