import { describe, expect, it } from "vitest";
import {
  createDistributionSchema,
  createMonetaryDistributionSchema,
  listDistributionsQuerySchema,
} from "../../../../../src/modules/project/distributions/distribution.schema.js";

describe("distribution request schemas", () => {
  it("accepts an inventory distribution", () => {
    expect(createDistributionSchema.safeParse({
      projectId: "1",
      familyId: "2",
      parcelTemplateIds: ["3"],
    }).success).toBe(true);
  });

  it("rejects duplicate monetary-aid IDs in one request", () => {
    expect(createMonetaryDistributionSchema.safeParse({
      projectId: "1",
      familyId: "2",
      monetaries: [
        { projectMonetaryAidId: "3" },
        { projectMonetaryAidId: "3" },
      ],
    }).success).toBe(false);
  });

  it("parses list filters and rejects conflicting distribution types", () => {
    expect(listDistributionsQuerySchema.parse({ monetaryOnly: "true" }).monetaryOnly).toBe(true);
    expect(listDistributionsQuerySchema.parse({ projectId: "9" }).projectId).toBe("9");
    expect(listDistributionsQuerySchema.safeParse({
      monetaryOnly: "true",
      inventoryOnly: "true",
    }).success).toBe(false);
  });
});
