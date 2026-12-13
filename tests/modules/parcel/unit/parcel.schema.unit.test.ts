import { describe, expect, it } from "vitest";
import { ParcelTemplateStatus } from "../../../../src/generated/prisma/enums.js";
import {
  createTemplateSchema,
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
      items: [{ itemId: "1", quantity: "2" }],
    });
    const negativeQuantity = createTemplateSchema.safeParse({
      name: "Family Kit",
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
      items: [{ itemId: "1", quantity: 2 }],
    });
    const withDescription = createTemplateSchema.safeParse({
      name: "Family Kit",
      description: "Essential household supplies",
      status: ParcelTemplateStatus.ACTIVE,
      items: [{ itemId: "1", quantity: 2 }],
    });

    expect(withoutDescription).toMatchObject({
      name: "Family Kit",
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
});
