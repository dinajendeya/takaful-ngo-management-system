import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { DonorAccountStatus } from "../../../generated/prisma/enums.js";
import type { ListDonorAccountsQuery } from "./donor-account.types.js";

import type { DbClient } from "../../../common/types/db-client.type.js";
type DonorAccountFilters = Pick<ListDonorAccountsQuery, "status">;

const buildDonorAccountWhere = (
  donorId: bigint,
  filters: DonorAccountFilters,
): Prisma.DonorAccountWhereInput => ({
  donorId,
  ...(filters.status !== undefined && { status: filters.status }),
});

export const findById = async (id: bigint, db: DbClient = prisma) =>
  db.donorAccount.findUnique({ where: { id } });

export const findByCurrency = async (donorId: bigint, currency: string, db: DbClient = prisma) =>
  db.donorAccount.findUnique({ where: { donorId_currency: { donorId, currency } } });

export const findManyByDonorId = async (
  donorId: bigint,
  filters: DonorAccountFilters,
  skip: number,
  take: number,
) =>
  prisma.donorAccount.findMany({
    where: buildDonorAccountWhere(donorId, filters),
    orderBy: { createdAt: "asc" },
    skip,
    take,
  });

export const countByDonorId = async (donorId: bigint, filters: DonorAccountFilters) =>
  prisma.donorAccount.count({ where: buildDonorAccountWhere(donorId, filters) });

export const createAccount = async (donorId: bigint, currency: string, db: DbClient = prisma) =>
  db.donorAccount.create({ data: { donorId, currency } });

export const update = async (
  id: bigint,
  data: { status?: DonorAccountStatus; suspendedReason?: string | null },
  db: DbClient = prisma,
) => db.donorAccount.update({ where: { id }, data });

export const recordDonation = async (
  id: bigint,
  amount: Prisma.Decimal | number,
  now: Date,
  setFirstDonationAt: boolean,
  db: DbClient = prisma,
) =>
  db.donorAccount.update({
    where: { id },
    data: {
      totalDonated: { increment: amount },
      donationCount: { increment: 1 },
      lastDonationAt: now,
      ...(setFirstDonationAt && { firstDonationAt: now }),
    },
  });
