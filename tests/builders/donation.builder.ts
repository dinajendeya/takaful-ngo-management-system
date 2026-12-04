import type { Prisma } from "../../src/generated/prisma/client.js";
import { DonationDetailStatus, DonationStatus } from "../../src/generated/prisma/enums.js";
import { prisma } from "../../src/lib/prisma.js";

export type CreateTestDonationMonetaryInput = {
  amount: Prisma.Decimal | number;
  donorAccountId?: bigint;
  status?: DonationDetailStatus;
};

export type CreateTestDonationItemInput = {
  itemId: bigint;
  quantity: Prisma.Decimal | number;
  status?: DonationDetailStatus;
};

export type CreateTestDonationParcelInput = {
  parcelTemplateId: bigint;
  quantity: number;
  status?: DonationDetailStatus;
};

export type CreateTestDonationOverrides = Partial<
  Omit<Prisma.DonationUncheckedCreateInput, "donorId">
> & {
  monetary?: CreateTestDonationMonetaryInput;
  pledgedItems?: CreateTestDonationItemInput[];
  pledgedParcels?: CreateTestDonationParcelInput[];
  items?: CreateTestDonationItemInput[];
  parcels?: CreateTestDonationParcelInput[];
};

const donationInclude = {
  donor: true,
  project: true,
  monetary: { include: { donorAccount: true } },
  pledgedItems: { include: { item: true } },
  pledgedParcels: { include: { parcelTemplate: true } },
} as const;

export const createTestDonation = async (
  donorId: bigint,
  overrides: CreateTestDonationOverrides = {},
) => {
  const {
    monetary,
    pledgedItems,
    pledgedParcels,
    items,
    parcels,
    ...donationOverrides
  } = overrides;

  const resolvedItems = pledgedItems ?? items;
  const resolvedParcels = pledgedParcels ?? parcels;

  return prisma.$transaction(async (tx) => {
    let donorAccountId = monetary?.donorAccountId;
    if (monetary && donorAccountId === undefined) {
      const account =
        (await tx.donorAccount.findFirst({
          where: { donorId },
          orderBy: { createdAt: "asc" },
        })) ??
        (await tx.donorAccount.create({
          data: { donorId, currency: "USD" },
        }));
      donorAccountId = account.id;
    }

    return tx.donation.create({
      data: {
        donorId,
        status: donationOverrides.status ?? DonationStatus.PENDING,
        ...(donationOverrides.projectId !== undefined && {
          projectId: donationOverrides.projectId,
        }),
        ...(donationOverrides.receivedAt !== undefined && {
          receivedAt: donationOverrides.receivedAt,
        }),
        ...(donationOverrides.note !== undefined && { note: donationOverrides.note }),
        ...(monetary &&
          donorAccountId !== undefined && {
            monetary: {
              create: {
                donorAccountId,
                amount: monetary.amount,
                status: monetary.status ?? DonationDetailStatus.PENDING,
              },
            },
          }),
        ...(resolvedItems &&
          resolvedItems.length > 0 && {
            pledgedItems: {
              create: resolvedItems.map((item) => ({
                itemId: item.itemId,
                quantity: item.quantity,
                status: item.status ?? DonationDetailStatus.PENDING,
              })),
            },
          }),
        ...(resolvedParcels &&
          resolvedParcels.length > 0 && {
            pledgedParcels: {
              create: resolvedParcels.map((parcel) => ({
                parcelTemplateId: parcel.parcelTemplateId,
                quantity: parcel.quantity,
                status: parcel.status ?? DonationDetailStatus.PENDING,
              })),
            },
          }),
      },
      include: donationInclude,
    });
  });
};
