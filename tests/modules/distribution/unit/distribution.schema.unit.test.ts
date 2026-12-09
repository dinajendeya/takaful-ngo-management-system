import { describe, expect, it } from "vitest";
import {
  distributorIdParamsSchema,
  listDistributionsQuerySchema,
  projectIdParamsSchema,
} from "../../../../src/modules/distribution/distributions/distribution.schema.js";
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

  it("rejects duplicate parcel-template IDs in one request", () => {
    expect(createParcelDistributionSchema.safeParse({
      projectId: "1",
      familyId: "2",
      parcelTemplateIds: ["3", "3"],
    }).success).toBe(false);
  });

  it("accepts a monetary aid and the account that will pay for it", () => {
    expect(createMonetaryDistributionSchema.safeParse({
      familyId: "2",
      projectMonetaryAidId: "3",
      financialAccountId: "4",
    }).success).toBe(true);
  });

  it("requires the selected financial account", () => {
    expect(createMonetaryDistributionSchema.safeParse({
      familyId: "2",
      projectMonetaryAidId: "3",
    }).success).toBe(false);
  });

  it("parses pagination for distribution list routes", () => {
    expect(listDistributionsQuerySchema.parse({ page: "2", limit: "10" })).toEqual({
      page: 2,
      limit: 10,
    });
  });

  it("validates distribution route parameters by their actual names", () => {
    expect(projectIdParamsSchema.safeParse({ projectId: "1" }).success).toBe(true);
    expect(distributorIdParamsSchema.safeParse({ distributorId: "1" }).success).toBe(true);
    expect(projectIdParamsSchema.safeParse({ id: "1" }).success).toBe(false);
  });
});
