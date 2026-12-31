import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  findById: vi.fn(),
}));

vi.mock("../../../../../src/lib/prisma.js", () => ({
  prisma: { $transaction: mocks.transaction },
}));
vi.mock("../../../../../src/modules/donation/donations/donation.repository.js", () => ({
  findById: mocks.findById,
}));

import * as donationService from "../../../../../src/modules/donation/donations/donation.service.js";
import { DonationStatus } from "../../../../../src/generated/prisma/enums.js";
import { PrincipalType } from "../../../../../src/common/types/auth-user.js";

describe("donation cancellation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("allows cancellation only by the owning donor", async () => {
    mocks.transaction.mockImplementation(async (callback) => callback({}));
    mocks.findById.mockResolvedValue({
      id: 5n,
      donorId: 2n,
      status: DonationStatus.PENDING,
    });

    await expect(donationService.cancel("5", {
      sub: "1",
      principalType: PrincipalType.DONOR,
      sessionVersion: 0,
    })).rejects.toThrow("Forbidden");
  });

  it("rejects cancellation after processing has started", async () => {
    mocks.transaction.mockImplementation(async (callback) => callback({}));
    mocks.findById.mockResolvedValue({
      id: 5n,
      donorId: 1n,
      status: DonationStatus.PARTIAL,
    });

    await expect(donationService.cancel("5", {
      sub: "1",
      principalType: PrincipalType.DONOR,
      sessionVersion: 0,
    })).rejects.toThrow("Only pending donations can be cancelled");
  });
});
