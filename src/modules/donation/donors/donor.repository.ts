import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { DonorAccountStatus } from "../../../generated/prisma/enums.js";

type DbClient = Prisma.TransactionClient | typeof prisma;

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

export const findMany = async (skip: number, take: number) =>
  prisma.donor.findMany({
    skip,
    take,
    orderBy: { createdAt: "desc" },
    select: {
      ...donorPublicFields,
      _count: { select: { donations: true } },
    },
  });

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

export const findAccountsByDonorId = async (donorId: bigint) =>
  prisma.donorAccount.findMany({ where: { donorId }, orderBy: { createdAt: "asc" } });

export const createAccount = async (donorId: bigint, currency: string, db: DbClient = prisma) =>
  db.donorAccount.create({ data: { donorId, currency } });

export const updateAccount = async (
  id: bigint,
  data: { status?: DonorAccountStatus; suspendedReason?: string | null },
  db: DbClient = prisma,
) => db.donorAccount.update({ where: { id }, data });
