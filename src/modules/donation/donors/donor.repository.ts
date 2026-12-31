import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { ListDonorsQuery } from "./donor.types.js";

import type { DbClient } from "../../../common/types/db-client.type.js";
type DonorFilters = Pick<ListDonorsQuery, "search">;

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
