import { describe, expect, it } from "vitest";
import { listDistributionsQuerySchema } from "../../../../src/modules/distribution/distributions/distribution.schema.js";
import { createMonetaryDistributionSchema } from "../../../../src/modules/distribution/monetary-distributions/monetary-distribution.schema.js";
import { createParcelDistributionSchema } from "../../../../src/modules/distribution/parcel-distributions/parcel-distribution.schema.js";

describe("distribution request schemas", () => {
  it("accepts an inventory distribution", () => {
    expect(createParcelDistributionSchema.safeParse({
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

  it("parses pagination for distribution list routes", () => {
    expect(listDistributionsQuerySchema.parse({ page: "2", limit: "10" })).toEqual({
      page: 2,
      limit: 10,
    });
  });
});
