import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  donationFindById: vi.fn(),
}));

vi.mock("../../../../../src/lib/prisma.js", () => ({
  prisma: { $transaction: mocks.transaction },
}));
vi.mock("../../../../../src/modules/donation/donations/donation.repository.js", () => ({
  findById: mocks.donationFindById,
}));

import * as donationService from "../../../../../src/modules/donation/donations/donation.service.js";
import { DonationStatus, UserRole } from "../../../../../src/generated/prisma/enums.js";
import { PrincipalType } from "../../../../../src/common/types/auth-user.js";

const inventoryActor = {
  sub: "10",
  principalType: PrincipalType.USER,
  role: UserRole.INVENTORY_MANAGER,
};

describe("inventory donation receipt", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("rejects actors without an inventory receiving role", async () => {
    await expect(donationService.receiveInventory("5", { destinationInventoryId: "2" }, {
      sub: "10",
      principalType: PrincipalType.USER,
      role: UserRole.FINANCE_MANAGER,
    })).rejects.toThrow("You are not authorized to perform this action");
  });

  it("rejects donations without item or parcel pledges", async () => {
    mocks.transaction.mockImplementation(async (callback) => callback({
      donation: {
        findUnique: vi.fn().mockResolvedValue({
          id: 5n,
          status: DonationStatus.PENDING,
          pledgedItems: [],
          pledgedParcels: [],
        }),
      },
    }));
    mocks.donationFindById.mockResolvedValue({ id: 5n });

    await expect(donationService.receiveInventory(
      "5",
      { destinationInventoryId: "2" },
      inventoryActor,
    )).rejects.toThrow("This donation has no inventory pledges");
  });
});
