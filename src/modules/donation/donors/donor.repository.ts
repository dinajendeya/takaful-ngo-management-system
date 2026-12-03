import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { DonorAccountStatus } from "../../../generated/prisma/enums.js";
import type { ListDonorAccountsQuery, ListDonorsQuery } from "./donor.types.js";

type DbClient = Prisma.TransactionClient | typeof prisma;
type DonorFilters = Pick<ListDonorsQuery, "search">;
type DonorAccountFilters = Pick<ListDonorAccountsQuery, "status">;

const buildDonorWhere = (filters: DonorFilters): Prisma.DonorWhereInput => ({
  ...(filters.search !== undefined && {
    OR: [
      { name: { contains: filters.search, mode: "insensitive" } },
      { contactPerson: { contains: filters.search, mode: "insensitive" } },
      { email: { contains: filters.search, mode: "insensitive" } },
      { phone: { contains: filters.search, mode: "insensitive" } },
    ],
  }),
});

const donorPublicFields = {
  id: true,
  name: true,
  contactPerson: true,
  phone: true,
  email: true,
  donorType: true,
  notes: true,
  createdAt: true,
  accounts: true,
} as const;

export const findById = async (id: bigint, db: DbClient = prisma) =>
  db.donor.findUnique({ where: { id }, select: donorPublicFields });

export const findMany = async (filters: DonorFilters, skip: number, take: number) =>
  prisma.donor.findMany({
    where: buildDonorWhere(filters),
    skip,
    take,
    orderBy: { createdAt: "desc" },
    select: {
      ...donorPublicFields,
      _count: { select: { donations: true } },
    },
  });

export const count = async (filters: DonorFilters) =>
  prisma.donor.count({ where: buildDonorWhere(filters) });

export const findByEmail = async (email: string, db: DbClient = prisma) =>
  db.donor.findUnique({ where: { email }, select: { id: true } });

export const create = async (
  data: {
    name: string;
    contactPerson: string;
    phone: string;
    email: string;
    donorType: Prisma.DonorCreateInput["donorType"];
    passwordHash: string;
    notes?: string;
  },
  db: DbClient = prisma,
) => db.donor.create({ data, select: donorPublicFields });

export const update = async (
  id: bigint,
  data: Prisma.DonorUpdateInput,
  db: DbClient = prisma,
) =>
  db.donor.update({ where: { id }, data, select: donorPublicFields });

export const findAccountById = async (id: bigint, db: DbClient = prisma) =>
  db.donorAccount.findUnique({ where: { id } });

export const findAccountByCurrency = async (donorId: bigint, currency: string, db: DbClient = prisma) =>
  db.donorAccount.findUnique({ where: { donorId_currency: { donorId, currency } } });

const buildDonorAccountWhere = (donorId: bigint, filters: DonorAccountFilters): Prisma.DonorAccountWhereInput => ({
  donorId,
  ...(filters.status !== undefined && { status: filters.status }),
});

export const findAccountsByDonorId = async (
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

export const countAccountsByDonorId = async (donorId: bigint, filters: DonorAccountFilters) =>
  prisma.donorAccount.count({ where: buildDonorAccountWhere(donorId, filters) });

export const createAccount = async (donorId: bigint, currency: string, db: DbClient = prisma) =>
  db.donorAccount.create({ data: { donorId, currency } });

export const updateAccount = async (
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
