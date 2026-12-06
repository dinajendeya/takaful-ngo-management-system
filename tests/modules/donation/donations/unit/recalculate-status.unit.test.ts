import { describe, expect, it, vi } from "vitest";
import type { Prisma } from "../../../../../src/generated/prisma/client.js";
import {
  DonationDetailStatus,
  DonationStatus,
} from "../../../../../src/generated/prisma/enums.js";
import { recalculateDonationStatus } from "../../../../../src/modules/donation/donations/donation.service.js";

type StatusCase = {
  name: string;
  monetary?: DonationDetailStatus;
  items?: DonationDetailStatus[];
  parcels?: DonationDetailStatus[];
  expected: DonationStatus;
  receivedAtExpected: boolean;
};

const cases: StatusCase[] = [
  {
    name: "all cancelled",
    monetary: DonationDetailStatus.CANCELLED,
    items: [DonationDetailStatus.CANCELLED],
    expected: DonationStatus.CANCELLED,
    receivedAtExpected: false,
  },
  {
    name: "all received",
    monetary: DonationDetailStatus.RECEIVED,
    expected: DonationStatus.COMPLETED,
    receivedAtExpected: true,
  },
  {
    name: "received and pending",
    items: [DonationDetailStatus.RECEIVED],
    parcels: [DonationDetailStatus.PENDING],
    expected: DonationStatus.PARTIAL,
    receivedAtExpected: true,
  },
  {
    name: "all pending",
    monetary: DonationDetailStatus.PENDING,
    parcels: [DonationDetailStatus.PENDING],
    expected: DonationStatus.PENDING,
    receivedAtExpected: false,
  },
  {
    name: "received and cancelled",
    monetary: DonationDetailStatus.RECEIVED,
    items: [DonationDetailStatus.CANCELLED],
    expected: DonationStatus.COMPLETED,
    receivedAtExpected: true,
  },
];

describe("recalculateDonationStatus", () => {
  it.each(cases)("calculates $name as $expected", async (testCase) => {
    const update = vi.fn(async ({ data }: { data: { status: DonationStatus; receivedAt: Date | null } }) => data);
    const tx = {
      donation: {
        findUnique: vi.fn().mockResolvedValue({ id: 5n, receivedAt: null }),
        update,
      },
      donationMonetary: {
        findUnique: vi.fn().mockResolvedValue(
          testCase.monetary ? { status: testCase.monetary } : null,
        ),
      },
      donationItem: {
        findMany: vi.fn().mockResolvedValue(
          (testCase.items ?? []).map((status) => ({ status })),
        ),
      },
      donationParcel: {
        findMany: vi.fn().mockResolvedValue(
          (testCase.parcels ?? []).map((status) => ({ status })),
        ),
      },
    } as unknown as Prisma.TransactionClient;

    const result = await recalculateDonationStatus(tx, 5n);

    expect(result.status).toBe(testCase.expected);
    expect(result.receivedAt instanceof Date).toBe(testCase.receivedAtExpected);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: 5n },
      data: expect.objectContaining({ status: testCase.expected }),
    }));
  });
});
