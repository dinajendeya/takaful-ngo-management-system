import { describe, expect, it } from "vitest";
import { ParcelTemplateStatus } from "../../../../src/generated/prisma/enums.js";
import {
  createTemplateSchema,
  listParcelTemplatesQuerySchema,
  updateTemplateSchema,
} from "../../../../src/modules/parcels/parcel.schema.js";

describe("parcel template schemas", () => {
  it("rejects missing required fields when creating a template", () => {
    expect(createTemplateSchema.safeParse({}).success).toBe(false);
    expect(() => createTemplateSchema.parse({})).toThrow();
  });

  it("rejects non-number and negative item quantities", () => {
    const stringQuantity = createTemplateSchema.safeParse({
      name: "Family Kit",
      categoryId: "1",
      items: [{ itemId: "1", quantity: "2" }],
    });
    const negativeQuantity = createTemplateSchema.safeParse({
      name: "Family Kit",
      categoryId: "1",
      items: [{ itemId: "1", quantity: -2 }],
    });

    expect(stringQuantity.success).toBe(false);
    expect(negativeQuantity.success).toBe(false);
    expect(() => updateTemplateSchema.parse({
      items: [{ itemId: "1", quantity: -1 }],
    })).toThrow();
  });

  it("accepts valid create data with or without the optional description", () => {
    const withoutDescription = createTemplateSchema.parse({
      name: "Family Kit",
      categoryId: "1",
      items: [{ itemId: "1", quantity: 2 }],
    });
    const withDescription = createTemplateSchema.safeParse({
      name: "Family Kit",
      categoryId: "1",
      description: "Essential household supplies",
      status: ParcelTemplateStatus.ACTIVE,
      items: [{ itemId: "1", quantity: 2 }],
    });

    expect(withoutDescription).toMatchObject({
      name: "Family Kit",
      categoryId: "1",
      items: [{ itemId: "1", quantity: 2 }],
    });
    expect(withoutDescription).not.toHaveProperty("description");
    expect(withDescription).toMatchObject({
      success: true,
      data: {
        description: "Essential household supplies",
        status: ParcelTemplateStatus.ACTIVE,
      },
    });
  });

  it("accepts partial update data and rejects invalid update values", () => {
    expect(updateTemplateSchema.parse({ name: "Updated Kit" })).toEqual({
      name: "Updated Kit",
    });
    expect(updateTemplateSchema.safeParse({
      description: "A valid optional description",
      items: [{ itemId: "1", quantity: 3 }],
    }).success).toBe(true);
    expect(updateTemplateSchema.safeParse({ name: "" }).success).toBe(false);
  });

  it("validates category IDs for create, update, and list filtering", () => {
    expect(createTemplateSchema.safeParse({
      name: "Family Kit",
      categoryId: "1",
      items: [{ itemId: "1", quantity: 1 }],
    }).success).toBe(true);
    expect(createTemplateSchema.safeParse({
      name: "Family Kit",
      categoryId: "0",
      items: [{ itemId: "1", quantity: 1 }],
    }).success).toBe(false);
    expect(updateTemplateSchema.safeParse({ categoryId: "2" }).success).toBe(true);
    expect(listParcelTemplatesQuerySchema.safeParse({ categoryId: "3" }).success).toBe(true);
    expect(listParcelTemplatesQuerySchema.safeParse({ categoryId: "invalid" }).success).toBe(false);
  });
});
