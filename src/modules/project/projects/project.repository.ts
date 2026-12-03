import { prisma } from "../../../lib/prisma.js";
import type { Prisma } from "../../../generated/prisma/client.js";
import type { CreateProjectData, ProjectFilters, UpdateProjectData } from "./project.types.js";
import { ProjectParcelStatus, ProjectStatus } from "../../../generated/prisma/enums.js";

const includeRelations = {
  createdBy: { select: { id: true, fullName: true } },
  projectManager: { select: { id: true, fullName: true, email: true } },
  projectParcels: { include: { parcelTemplate: true } },
};

export const create = async (
  data: CreateProjectData,
  tx: Prisma.TransactionClient | typeof prisma = prisma,
) =>
  tx.project.create({
    data: {
      name: data.name,
      ...(data.description !== undefined && { description: data.description }),
      startDate: data.startDate,
      ...(data.endDate !== undefined && { endDate: data.endDate }),
      createdById: data.createdById,
      ...(data.projectManagerId !== undefined && { projectManagerId: data.projectManagerId }),
      projectParcels: {
        create: data.parcels.map((p) => ({
          parcelTemplateId: p.parcelTemplateId,
          targetQuantity: p.targetQuantity,
          availableQuantity: 0,
          status: "PENDING",
        })),
      },
    },
    include: includeRelations,
  });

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

export const lockForFinancialPosting = async (
  id: bigint,
  tx: Prisma.TransactionClient,
) =>
  tx.$queryRaw`SELECT "id" FROM "projects" WHERE "id" = ${id} FOR SHARE`;

const updateWithClient = async (
  id: bigint,
  data: UpdateProjectData,
  tx: Prisma.TransactionClient | typeof prisma,
) => {
    // 1. Update basic fields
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

    // 2. Handle Parcel Targets if provided
    if (data.parcels) {
      const existingParcels = await tx.projectParcel.findMany({ where: { projectId: id } });
      const existingMap = new Map(existingParcels.map((p) => [p.parcelTemplateId.toString(), p]));
      
      const incomingIds = new Set(data.parcels.map((p) => p.parcelTemplateId.toString()));

      // Remove parcels that are no longer in the payload
      const toDelete = existingParcels.filter((p) => !incomingIds.has(p.parcelTemplateId.toString()));
      if (toDelete.length > 0) {
        await tx.projectParcel.deleteMany({
          where: { projectId: id, parcelTemplateId: { in: toDelete.map((p) => p.parcelTemplateId) } },
        });
      }

      // Upsert incoming parcels
      for (const parcel of data.parcels) {
        const existing = existingMap.get(parcel.parcelTemplateId.toString());
        
        if (existing) {
          await tx.projectParcel.update({
            where: { projectId_parcelTemplateId: { projectId: id, parcelTemplateId: parcel.parcelTemplateId } },
            data: {
              targetQuantity: parcel.targetQuantity,
              ...(existing.beneficiariesCount >= parcel.targetQuantity
                ? { status: "COMPLETED" as const }
                : existing.availableQuantity > 0
                  ? { status: "PAUSED" as const }
                  : { status: "PENDING" as const }),
            },
          });
        } else {
          // New parcel added to project
          await tx.projectParcel.create({
            data: {
              projectId: id,
              parcelTemplateId: parcel.parcelTemplateId,
              targetQuantity: parcel.targetQuantity,
              availableQuantity: 0,
              status: "PENDING",
            },
          });
        }
      }
    }

    if (data.status === ProjectStatus.CANCELLED) {
      await tx.projectParcel.updateMany({
        where: { projectId: id },
        data: { status: ProjectParcelStatus.CANCELLED, availableQuantity: 0 },
      });
    } else if (data.parcels) {
      const parcels = await tx.projectParcel.findMany({ where: { projectId: id }, select: { status: true } });
      await tx.project.update({
        where: { id },
        data: { status: evaluateProjectStatus(parcels.map((parcel) => parcel.status)) },
      });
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

export const findParcel = async (
  projectId: bigint,
  parcelTemplateId: bigint,
  tx: Prisma.TransactionClient | typeof prisma = prisma,
) =>
  tx.projectParcel.findUnique({
    where: { projectId_parcelTemplateId: { projectId, parcelTemplateId } },
    include: { project: true, parcelTemplate: true },
  });

export const hasBranchDistribution = async (projectId: bigint, branchId: bigint) =>
  (await prisma.distribution.findFirst({
    where: { projectId, branchId },
    select: { id: true },
  })) !== null;

export const evaluateProjectStatus = (statuses: ProjectParcelStatus[]): ProjectStatus => {
  if (statuses.length === 0) return ProjectStatus.ACTIVE;
  if (statuses.every((status) => status === ProjectParcelStatus.CANCELLED)) return ProjectStatus.CANCELLED;
  if (statuses.every((status) => status === ProjectParcelStatus.COMPLETED || status === ProjectParcelStatus.CANCELLED)) {
    return ProjectStatus.COMPLETED;
  }
  if (statuses.every((status) =>
    status === ProjectParcelStatus.COMPLETED
    || status === ProjectParcelStatus.PAUSED
    || status === ProjectParcelStatus.CANCELLED
  )) return ProjectStatus.PAUSED;
  return ProjectStatus.ACTIVE;
};

const cancelProjectWithClient = async (
  id: bigint,
  tx: Prisma.TransactionClient | typeof prisma,
) => {
    await tx.projectParcel.updateMany({
      where: { projectId: id },
      data: { status: ProjectParcelStatus.CANCELLED, availableQuantity: 0 },
    });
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

const cancelParcelWithClient = async (
  projectId: bigint,
  parcelTemplateId: bigint,
  tx: Prisma.TransactionClient | typeof prisma,
) => {
  await tx.projectParcel.update({
    where: { projectId_parcelTemplateId: { projectId, parcelTemplateId } },
    data: { status: ProjectParcelStatus.CANCELLED, availableQuantity: 0 },
  });
  const parcels = await tx.projectParcel.findMany({
    where: { projectId },
    select: { status: true },
  });
  const projectStatus = evaluateProjectStatus(parcels.map((parcel) => parcel.status));
  return tx.project.update({
    where: { id: projectId },
    data: { status: projectStatus },
    include: includeRelations,
  });
};

export const cancelParcel = async (
  projectId: bigint,
  parcelTemplateId: bigint,
  tx: Prisma.TransactionClient | typeof prisma = prisma,
) =>
  tx === prisma
    ? prisma.$transaction((transactionClient) =>
        cancelParcelWithClient(projectId, parcelTemplateId, transactionClient),
      )
    : cancelParcelWithClient(projectId, parcelTemplateId, tx);