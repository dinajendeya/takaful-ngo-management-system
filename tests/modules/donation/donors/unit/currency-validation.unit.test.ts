import { describe, expect, it } from "vitest";
import { createDonorAccountSchema } from "../../../../../src/modules/donation/donor-accounts/donor-account.schema.js";

describe("donor account currencies", () => {
  it.each(["ILS", "USD", "JOD"])("accepts %s", (currency) => {
    expect(createDonorAccountSchema.safeParse({ currency }).success).toBe(true);
  });

  it("rejects currencies outside the supported set", () => {
    expect(createDonorAccountSchema.safeParse({ currency: "EUR" }).success).toBe(false);
  });
});
