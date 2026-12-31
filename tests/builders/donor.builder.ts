import { randomUUID } from "node:crypto";
import type { Prisma } from "../../src/generated/prisma/client.js";
import { DonorAccountStatus, DonorType } from "../../src/generated/prisma/enums.js";
import { PrincipalType } from "../../src/common/types/auth-user.js";
import { signAccessToken } from "../../src/common/utils/jwt.js";
import { prisma } from "../../src/lib/prisma.js";

let sequence = 0;

const nextSequence = () => {
  sequence = (sequence + 1) % 1000;
  return sequence.toString().padStart(3, "0");
};

const generateUniquePhone = () => {
  const randomDigits = (Number.parseInt(randomUUID().replace(/-/g, "").slice(0, 8), 16) % 100_000)
    .toString()
    .padStart(5, "0");
  return `05${randomDigits}${nextSequence()}`;
};

export type CreateTestDonorOverrides = Partial<Prisma.DonorUncheckedCreateInput>;
export type CreateTestDonorAccountOverrides = Partial<
  Omit<Prisma.DonorAccountUncheckedCreateInput, "donorId" | "currency">
>;

export const createTestDonor = (overrides: CreateTestDonorOverrides = {}) => {
  const uniqueSuffix = randomUUID();
  return prisma.donor.create({
    data: {
      name: overrides.name ?? `Test Donor ${uniqueSuffix.slice(0, 8)}`,
      contactPerson: overrides.contactPerson ?? `Contact ${uniqueSuffix.slice(0, 8)}`,
      phone: overrides.phone ?? generateUniquePhone(),
      email: overrides.email ?? `donor-${uniqueSuffix}@test.com`,
      passwordHash: overrides.passwordHash ?? "test-password-hash",
      donorType: overrides.donorType ?? DonorType.INDIVIDUAL,
      ...(overrides.refreshToken !== undefined && { refreshToken: overrides.refreshToken }),
      ...(overrides.emailVerifiedAt !== undefined && { emailVerifiedAt: overrides.emailVerifiedAt }),
      ...(overrides.sessionVersion !== undefined && { sessionVersion: overrides.sessionVersion }),
      ...(overrides.notes !== undefined && { notes: overrides.notes }),
    },
    include: {
      accounts: true,
    },
  });
};

export const createTestDonorAccessToken = (donor: { id: bigint; sessionVersion: number }) =>
  signAccessToken({
    sub: donor.id.toString(),
    principalType: PrincipalType.DONOR,
    sessionVersion: donor.sessionVersion,
  });

export const createTestDonorAccount = (
  donorId: bigint,
  currency = "USD",
  overrides: CreateTestDonorAccountOverrides = {},
) =>
  prisma.donorAccount.create({
    data: {
      donorId,
      currency,
      status: overrides.status ?? DonorAccountStatus.ACTIVE,
      ...(overrides.totalDonated !== undefined && { totalDonated: overrides.totalDonated }),
      ...(overrides.lastDonationAt !== undefined && {
        lastDonationAt: overrides.lastDonationAt,
      }),
      ...(overrides.firstDonationAt !== undefined && {
        firstDonationAt: overrides.firstDonationAt,
      }),
      ...(overrides.donationCount !== undefined && {
        donationCount: overrides.donationCount,
      }),
      ...(overrides.suspendedReason !== undefined && {
        suspendedReason: overrides.suspendedReason,
      }),
    },
  });
