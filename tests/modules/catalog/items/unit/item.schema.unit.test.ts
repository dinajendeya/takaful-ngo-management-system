import { describe, expect, it } from "vitest";
import { Unit } from "../../../../../src/generated/prisma/enums.js";
import {
  createItemSchema,
  listItemsQuerySchema,
  updateItemSchema,
} from "../../../../../src/modules/catalog/items/item.schema.js";

describe("item schemas", () => {
  it("accepts valid item data, optional descriptions, and trims item names", () => {
    expect(createItemSchema.parse({
      categoryId: "12",
      name: "  Rice  ",
      unit: Unit.KILOGRAM,
    })).toEqual({
      categoryId: "12",
      name: "Rice",
      unit: Unit.KILOGRAM,
    });
    expect(createItemSchema.safeParse({
      categoryId: "12",
      name: "Rice",
      unit: Unit.KILOGRAM,
      description: "Long grain",
    })).toMatchObject({ success: true, data: { description: "Long grain" } });
  });

  it("rejects missing required fields, invalid IDs, and invalid units", () => {
    expect(createItemSchema.safeParse({}).success).toBe(false);
    expect(createItemSchema.safeParse({
      categoryId: "abc",
      name: "Rice",
      unit: Unit.KILOGRAM,
    }).success).toBe(false);
    expect(createItemSchema.safeParse({
      categoryId: "12",
      name: "Rice",
      unit: "INVALID_UNIT",
    }).success).toBe(false);
  });

  it("enforces name and description boundaries", () => {
    const required = { categoryId: "12", unit: Unit.PIECE };
    expect(createItemSchema.safeParse({
      ...required,
      name: "x".repeat(150),
      description: "y".repeat(5000),
    }).success).toBe(true);
    expect(createItemSchema.safeParse({
      ...required,
      name: "x".repeat(151),
    }).success).toBe(false);
    expect(createItemSchema.safeParse({
      ...required,
      name: "   ",
    }).success).toBe(false);
    expect(createItemSchema.safeParse({
      ...required,
      name: "Valid",
      description: "y".repeat(5001),
    }).success).toBe(false);
  });

  it("strips unknown keys and coerces list query values", () => {
    expect(createItemSchema.parse({
      categoryId: "12",
      name: "Rice",
      unit: Unit.PIECE,
      extra: true,
    })).not.toHaveProperty("extra");
    expect(listItemsQuerySchema.parse({
      page: "2",
      limit: "10",
      categoryId: "12",
      includeDeleted: "true",
    })).toMatchObject({
      page: 2,
      limit: 10,
      categoryId: "12",
      includeDeleted: true,
    });
    expect(listItemsQuerySchema.parse({}).includeDeleted).toBe(false);
    expect(listItemsQuerySchema.parse({ includeDeleted: "false" }).includeDeleted).toBe(false);
  });

  it("accepts partial updates and trims updated names", () => {
    expect(updateItemSchema.parse({ name: "  Beans " })).toEqual({ name: "Beans" });
    expect(updateItemSchema.safeParse({ unit: "INVALID_UNIT" }).success).toBe(false);
  });
});
