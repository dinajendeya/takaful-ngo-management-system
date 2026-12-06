import type { Prisma } from "../../../generated/prisma/client.js";

export const findProjectForDistribution = async (
  id: bigint,
  tx: Prisma.TransactionClient,
) =>
  tx.project.findUnique({
    where: { id },
    select: { id: true, status: true },
  });

export const findAidsForDistribution = async (
  ids: bigint[],
  tx: Prisma.TransactionClient,
) =>
  tx.projectMonetaryAid.findMany({
    where: { id: { in: ids } },
    include: { projectFund: { include: { financialAccount: true } } },
  });

export const findExistingReceipt = async (
  familyId: bigint,
  aidIds: bigint[],
  tx: Prisma.TransactionClient,
) =>
  tx.familyReceivedMonetary.findFirst({
    where: { familyId, projectMonetaryAidId: { in: aidIds } },
    select: { id: true },
  });

