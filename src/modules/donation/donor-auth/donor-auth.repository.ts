import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";

import type { DbClient } from "../../../common/types/db-client.type.js";

export const findByEmail = async (email: string, db: DbClient = prisma) =>
  db.donor.findUnique({ where: { email } });

export const findByRefreshToken = async (refreshToken: string) =>
  prisma.donor.findFirst({ where: { refreshToken } });

export const findById = async (id: bigint, db: DbClient = prisma) =>
  db.donor.findUnique({ where: { id } });

export const create = async (data: {
  name: string;
  contactPerson: string;
  phone: string;
  email: string;
  donorType: Prisma.DonorCreateInput["donorType"];
  passwordHash: string;
}, db: DbClient = prisma) => db.donor.create({ data });

export const updateAuth = async (
  id: bigint,
  data: {
    refreshToken?: string | null;
    passwordHash?: string;
    sessionVersion?: Prisma.DonorUpdateInput["sessionVersion"];
    emailVerifiedAt?: Date | null;
  },
  db: DbClient = prisma,
) =>
  db.donor.update({
    where: { id },
    data,
  });

export const rotateRefreshToken = async (
  id: bigint,
  currentHash: string,
  newHash: string
) =>
  prisma.donor.updateMany({
    where: { id, refreshToken: currentHash },
    data: { refreshToken: newHash },
  });