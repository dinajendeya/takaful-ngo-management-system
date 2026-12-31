import type { Prisma } from "../../../generated/prisma/client.js";
import { prisma } from "../../../lib/prisma.js";
import { recordAudit } from "../../../common/utils/audit.js";

import type { DbClient } from "../../../common/types/db-client.type.js";

export const withTransaction = <T>(work: (tx: Prisma.TransactionClient) => Promise<T>) =>
  prisma.$transaction(work);

export const findProject = async (
  id: bigint,
  tx: DbClient = prisma,
) =>
  tx.project.findUnique({
    where: { id },
    select: { id: true, projectManagerId: true },
  });

export const findProjectForCreation = async (id: bigint, tx: DbClient) =>
  tx.project.findUnique({ where: { id }, select: { id: true, status: true } });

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

export const findByProjectAndId = async (
  projectId: bigint,
  aidId: bigint,
  tx: DbClient = prisma,
) =>
  tx.projectMonetaryAid.findFirst({
    where: { id: aidId, projectId },
    include: includeRelations,
  });

export const hasReceipts = async (aidId: bigint, tx: DbClient = prisma) =>
  (await tx.familyReceivedMonetary.count({ where: { projectMonetaryAidId: aidId } })) > 0;

export const update = async (
  aidId: bigint,
  data: Prisma.ProjectMonetaryAidUpdateInput,
  tx: DbClient,
) =>
  tx.projectMonetaryAid.update({
    where: { id: aidId },
    data,
    include: includeRelations,
  });

export const updateStatus = async (
  aidId: bigint,
  status: Prisma.ProjectMonetaryAidUpdateInput["status"],
  tx: DbClient,
) =>
  tx.projectMonetaryAid.update({
    where: { id: aidId },
    data: { status },
    include: includeRelations,
  });

export const lockForDistribution = async (id: bigint, tx: Prisma.TransactionClient) =>
  tx.$queryRaw`SELECT "id" FROM "project_monetary_aids" WHERE "id" = ${id} FOR UPDATE`;

export const recordMonetaryAidAudit = async (
  data: Parameters<typeof recordAudit>[0],
  tx: Prisma.TransactionClient,
) => recordAudit(data, tx);
