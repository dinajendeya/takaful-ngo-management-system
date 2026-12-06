import { describe, expect, it } from "vitest";
import { createProjectSchema, updateProjectSchema } from "../../../../../src/modules/project/projects/project.schema.js";

describe("project request schemas", () => {
  it("does not require or retain parcel target arrays", () => {
    const createResult = createProjectSchema.parse({
      name: "Community support",
      startDate: "2026-01-01",
      parcels: [{ parcelTemplateId: "1", targetQuantity: 3 }],
    });
    const updateResult = updateProjectSchema.parse({
      name: "Updated support",
      parcels: [{ parcelTemplateId: "1", targetQuantity: 3 }],
    });

    expect(createResult).not.toHaveProperty("parcels");
    expect(updateResult).not.toHaveProperty("parcels");
  });
});

