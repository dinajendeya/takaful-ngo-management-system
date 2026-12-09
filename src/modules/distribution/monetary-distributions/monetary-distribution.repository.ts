import type { Prisma } from "../../../generated/prisma/client.js";

export const findProjectForDistribution = async (
  id: bigint,
  tx: Prisma.TransactionClient,
) =>
  tx.project.findUnique({
    where: { id },
    select: { id: true, status: true },
  });

export const findAidForDistribution = async (
  id: bigint,
  tx: Prisma.TransactionClient,
) =>
  tx.projectMonetaryAid.findUnique({
    where: { id },
    select: {
      id: true,
      projectId: true,
      amount: true,
      currency: true,
      description: true,
      targetQuantity: true,
      status: true,
    },
  });

export const findFamilyForDistribution = async (
  id: bigint,
  tx: Prisma.TransactionClient,
) =>
  tx.family.findUnique({
    where: { id },
    select: { id: true, branchId: true },
  });

export const findExistingReceipt = async (
  familyId: bigint,
  aidId: bigint,
  tx: Prisma.TransactionClient,
) =>
  tx.familyReceivedMonetary.findFirst({
    where: { familyId, projectMonetaryAidId: aidId },
    select: { id: true },
  });

export const countReceivedAids = async (aidId: bigint, tx: Prisma.TransactionClient) =>
  tx.familyReceivedMonetary.count({ where: { projectMonetaryAidId: aidId } });

