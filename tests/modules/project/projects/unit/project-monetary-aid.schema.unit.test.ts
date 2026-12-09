import { describe, expect, it } from "vitest";
import { createProjectMonetaryAidSchema } from "../../../../../src/modules/project/monetary-aids/monetary-aid.schema.js";

describe("project monetary aid schema", () => {
  it("accepts a positive amount in a supported currency", () => {
    expect(createProjectMonetaryAidSchema.safeParse({
      amount: 125,
      currency: "ILS",
      targetQuantity: 2,
      description: "Family cash support",
    }).success).toBe(true);
  });

  it("defaults the beneficiary target and rejects invalid targets", () => {
    expect(createProjectMonetaryAidSchema.parse({
      amount: 125,
      currency: "USD",
    }).targetQuantity).toBe(1);
    expect(createProjectMonetaryAidSchema.safeParse({
      amount: 125,
      currency: "USD",
      targetQuantity: 0,
    }).success).toBe(false);
  });

  it("allows a null currency and an optional project fund", () => {
    expect(createProjectMonetaryAidSchema.safeParse({
      amount: 125,
      currency: null,
    }).success).toBe(true);
  });

  it("rejects zero amounts and unsupported currencies", () => {
    expect(createProjectMonetaryAidSchema.safeParse({
      projectFundId: "1",
      amount: 0,
      currency: "USD",
    }).success).toBe(false);
    expect(createProjectMonetaryAidSchema.safeParse({
      amount: 125,
      currency: "EUR",
    }).success).toBe(false);
  });
});
