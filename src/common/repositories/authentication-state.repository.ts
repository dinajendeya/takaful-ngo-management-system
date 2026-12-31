import { prisma } from "../../lib/prisma.js";

export const findUserState = (id: bigint) =>
  prisma.user.findUnique({
    where: { id },
    select: { isActive: true, sessionVersion: true },
  });

export const findDonorState = (id: bigint) =>
  prisma.donor.findUnique({
    where: { id },
    select: { sessionVersion: true },
  });
