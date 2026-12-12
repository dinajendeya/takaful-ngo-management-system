import { prisma } from "../../../lib/prisma.js";
import { Prisma } from "../../../generated/prisma/client.js";
import type { CreateProjectData, ProjectFilters, UpdateProjectData } from "./project.types.js";
import { ProjectStatus } from "../../../generated/prisma/enums.js";
import * as parcelAidRepository from "../parcel-aids/parcel-aid.repository.js";
import { recordAudit } from "../../../common/utils/audit.js";

export const withTransaction = <T>(work: (tx: Prisma.TransactionClient) => Promise<T>) =>
  prisma.$transaction(work);

export const recordProjectAudit = async (
  data: Parameters<typeof recordAudit>[0],
  tx: Prisma.TransactionClient,
) => recordAudit(data, tx);

const includeRelations = {
  createdBy: { select: { id: true, fullName: true } },
  projectManager: { select: { id: true, fullName: true, email: true } },
  projectParcels: { include: { parcelTemplate: true } },
};

const createWithClient = async (
  data: CreateProjectData,
  tx: Prisma.TransactionClient,
) => {
  return tx.project.create({
    data: {
      name: data.name,
      ...(data.description !== undefined && { description: data.description }),
      startDate: data.startDate,
      ...(data.endDate !== undefined && { endDate: data.endDate }),
      createdById: data.createdById,
      ...(data.projectManagerId !== undefined && { projectManagerId: data.projectManagerId }),
    },
    include: includeRelations,
  });
};

export const create = async (
  data: CreateProjectData,
  tx: Prisma.TransactionClient | typeof prisma = prisma,
) =>
  tx === prisma
    ? prisma.$transaction((transactionClient) => createWithClient(data, transactionClient))
    : createWithClient(data, tx);

const buildWhere = (filters: ProjectFilters): Prisma.ProjectWhereInput => ({
  ...(filters.search && {
    OR: [
      { name: { contains: filters.search } },
      { description: { contains: filters.search } },
    ],
  }),
  ...(filters.status && { status: filters.status }),
});

export const findMany = async (filters: ProjectFilters, skip: number, take: number) =>
  prisma.project.findMany({
    where: buildWhere(filters),
    include: includeRelations,
    skip,
    take,
    orderBy: { createdAt: "desc" },
  });

export const findIdsByManagerId = async (projectManagerId: bigint) =>
  prisma.project.findMany({
    where: { projectManagerId },
    select: { id: true },
  }).then((projects) => projects.map((project) => project.id));

export const count = async (filters: ProjectFilters) =>
  prisma.project.count({ where: buildWhere(filters) });

export const findById = async (
  id: bigint,
  tx: Prisma.TransactionClient | typeof prisma = prisma,
) =>
  tx.project.findUnique({
    where: { id },
    include: includeRelations,
  });

export const findByName = async (name: string, excludeId?: bigint) =>
  prisma.project.findFirst({
    where: {
      name,
      ...(excludeId !== undefined && { id: { not: excludeId } }),
    },
    select: { id: true },
  });

export const lockForFinancialPosting = async (
  id: bigint,
  tx: Prisma.TransactionClient,
) =>
  tx.$queryRaw`SELECT "id" FROM "projects" WHERE "id" = ${id} FOR SHARE`;

const updateWithClient = async (
  id: bigint,
  data: UpdateProjectData,
  tx: Prisma.TransactionClient,
) => {
  await tx.project.update({
    where: { id },
    data: {
      ...(data.name !== undefined && { name: data.name }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.startDate !== undefined && { startDate: data.startDate }),
      ...(data.endDate !== undefined && { endDate: data.endDate }),
      ...(data.status !== undefined && { status: data.status }),
      ...(data.projectManagerId !== undefined && { projectManagerId: data.projectManagerId }),
    },
  });

  if (data.status === ProjectStatus.CANCELLED) {
    await parcelAidRepository.cancelProjectTargets(id, tx);
  }

  return tx.project.findUniqueOrThrow({ where: { id }, include: includeRelations });
};

export const update = async (
  id: bigint,
  data: UpdateProjectData,
  tx: Prisma.TransactionClient | typeof prisma = prisma,
) =>
  tx === prisma
    ? prisma.$transaction((transactionClient) => updateWithClient(id, data, transactionClient))
    : updateWithClient(id, data, tx);

const cancelProjectWithClient = async (
  id: bigint,
  tx: Prisma.TransactionClient | typeof prisma,
) => {
  await parcelAidRepository.cancelProjectTargets(id, tx);
  return tx.project.update({
    where: { id },
    data: { status: ProjectStatus.CANCELLED },
    include: includeRelations,
  });
};

export const cancelProject = async (
  id: bigint,
  tx: Prisma.TransactionClient | typeof prisma = prisma,
) =>
  tx === prisma
    ? prisma.$transaction((transactionClient) => cancelProjectWithClient(id, transactionClient))
    : cancelProjectWithClient(id, tx);
