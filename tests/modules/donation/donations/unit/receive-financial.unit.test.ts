import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  transaction: vi.fn(),
  donationFindById: vi.fn(),
  accountFindById: vi.fn(),
  lockAccount: vi.fn(),
}));

vi.mock("../../../../../src/lib/prisma.js", () => ({
  prisma: { $transaction: mocks.transaction },
}));
vi.mock("../../../../../src/modules/donation/donations/donation.repository.js", () => ({
  findById: mocks.donationFindById,
}));
vi.mock("../../../../../src/modules/financial/accounts/account.repository.js", () => ({
  findById: mocks.accountFindById,
  lockForPosting: mocks.lockAccount,
}));

import * as donationService from "../../../../../src/modules/donation/donations/donation.service.js";
import {
  DonationStatus,
  UserRole,
} from "../../../../../src/generated/prisma/enums.js";
import { PrincipalType } from "../../../../../src/common/types/auth-user.js";

const financeActor = {
  sub: "10",
  principalType: PrincipalType.USER,
  role: UserRole.FINANCE_MANAGER,
};

describe("financial donation receipt", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("rejects actors without a receiving role", async () => {
    await expect(donationService.receiveFinancial("5", { destinationAccountId: "2" }, {
      sub: "10",
      principalType: PrincipalType.USER,
      role: UserRole.INVENTORY_MANAGER,
    })).rejects.toThrow("You are not authorized to perform this action");
  });

  it("rejects a donation without a monetary pledge", async () => {
    mocks.transaction.mockImplementation(async (callback) => callback({
      donation: { findUnique: vi.fn().mockResolvedValue({ id: 5n, status: DonationStatus.PENDING, monetary: null }) },
    }));
    mocks.donationFindById.mockResolvedValue({ id: 5n });

    await expect(donationService.receiveFinancial("5", { destinationAccountId: "2" }, financeActor))
      .rejects.toThrow("This donation has no monetary pledge");
  });

  it("rejects a destination account with a different currency", async () => {
    const donation = {
      id: 5n,
      status: DonationStatus.PENDING,
      projectId: null,
      monetary: {
        status: "PENDING",
        donorAccountId: 7n,
        amount: 25,
        donorAccount: {
          id: 7n,
          currency: "ILS",
          status: "ACTIVE",
          firstDonationAt: null,
        },
      },
    };
    mocks.transaction.mockImplementation(async (callback) => callback({
      donation: { findUnique: vi.fn().mockResolvedValue(donation) },
    }));
    mocks.donationFindById.mockResolvedValue({ id: 5n });
    mocks.lockAccount.mockResolvedValue(undefined);
    mocks.accountFindById.mockResolvedValue({ id: 2n, isActive: true, currency: "USD" });

    await expect(donationService.receiveFinancial("5", { destinationAccountId: "2" }, financeActor))
      .rejects.toThrow("The destination account currency must match the donor account currency");
  });
});
