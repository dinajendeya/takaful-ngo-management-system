import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  findDonorAccount: vi.fn(),
  transaction: vi.fn(),
  createDonation: vi.fn(),
  recordAudit: vi.fn(),
}));

vi.mock("../../../../../src/lib/prisma.js", () => ({
  prisma: {
    donorAccount: { findUnique: mocks.findDonorAccount },
    $transaction: mocks.transaction,
  },
}));
vi.mock("../../../../../src/modules/donation/donations/donation.repository.js", () => ({
  create: mocks.createDonation,
}));
vi.mock("../../../../../src/common/utils/audit.js", () => ({
  recordAudit: mocks.recordAudit,
}));

import * as donationService from "../../../../../src/modules/donation/donations/donation.service.js";
import { createDonationSchema } from "../../../../../src/modules/donation/donations/donation.schema.js";

describe("donation creation", () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it("rejects a monetary pledge from another donor's account", async () => {
    mocks.findDonorAccount.mockResolvedValue({
      donorId: 2n,
      status: "ACTIVE",
    });

    await expect(donationService.create({
      monetary: { amount: 25, donorAccountId: "4" },
    }, "1")).rejects.toThrow("You can only donate from your own accounts");

    expect(mocks.transaction).not.toHaveBeenCalled();
  });

  it("maps a mixed monetary, item, and parcel donation into the create payload", async () => {
    const data = createDonationSchema.parse({
      projectId: "7",
      monetary: { amount: 25, donorAccountId: "4" },
      items: [{ itemId: "9", quantity: 2 }],
      parcels: [{ parcelTemplateId: "11", quantity: 3 }],
    });
    const createdDonation = { id: 21n };
    mocks.findDonorAccount.mockResolvedValue({ donorId: 1n, status: "ACTIVE" });
    mocks.transaction.mockImplementation(async (callback) => callback({}));
    mocks.createDonation.mockResolvedValue(createdDonation);

    await expect(donationService.create(data, "1")).resolves.toBe(createdDonation);

    expect(mocks.createDonation).toHaveBeenCalledWith({
      donorId: 1n,
      projectId: 7n,
      monetary: { amount: 25, donorAccountId: 4n },
      items: [{ itemId: 9n, quantity: 2 }],
      parcels: [{ parcelTemplateId: 11n, quantity: 3 }],
    }, {});
    expect(mocks.recordAudit).toHaveBeenCalled();
  });
});
