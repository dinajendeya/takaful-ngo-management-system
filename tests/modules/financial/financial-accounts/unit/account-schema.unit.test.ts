import { describe, expect, it } from "vitest";
import { createAccountSchema } from "../../../../../src/modules/financial/accounts/account.schema.js";

describe("create financial account schema", () => {
  it("accepts supported currencies", () => {
    for (const currency of ["ILS", "USD", "JOD"]) {
      expect(createAccountSchema.safeParse({ name: "Main", currency }).success).toBe(true);
    }
  });

  it("rejects currencies outside ILS, USD, and JOD", () => {
    expect(createAccountSchema.safeParse({ name: "Main", currency: "EUR" }).success).toBe(false);
  });
});
