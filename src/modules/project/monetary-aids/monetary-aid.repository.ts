import type { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../../lib/prisma.js";

type DbClient = Prisma.TransactionClient | typeof prisma;

const includeRelations = {
  project: { select: { id: true, name: true, projectManagerId: true } },
  projectFund: {
    include: {
      project: { select: { id: true, name: true } },
      financialAccount: true,
    },
  },
};

export const create = async (
  data: Prisma.ProjectMonetaryAidUncheckedCreateInput,
  tx: DbClient = prisma,
) =>
  tx.projectMonetaryAid.create({
    data,
    include: includeRelations,
  });

export const findById = async (id: bigint, tx: DbClient = prisma) =>
  tx.projectMonetaryAid.findUnique({
    where: { id },
    include: includeRelations,
  });

export const findManyByProjectId = async (projectId: bigint, tx: DbClient = prisma) =>
  tx.projectMonetaryAid.findMany({
    where: { projectId },
    include: includeRelations,
    orderBy: { id: "asc" },
  });

export const lockForDistribution = async (id: bigint, tx: Prisma.TransactionClient) =>
  tx.$queryRaw`SELECT "id" FROM "project_monetary_aids" WHERE "id" = ${id} FOR UPDATE`;
