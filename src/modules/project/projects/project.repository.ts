import { prisma } from "../../../lib/prisma.js";
import { Prisma } from "../../../generated/prisma/client.js";
import type { CreateProjectData, ProjectFilters, UpdateProjectData } from "./project.types.js";
import { ProjectParcelStatus, ProjectStatus } from "../../../generated/prisma/enums.js";

const includeRelations = {
  createdBy: { select: { id: true, fullName: true } },
  projectManager: { select: { id: true, fullName: true, email: true } },
  projectParcels: { include: { parcelTemplate: true } },
};

const parcelDetailsInclude = {
  project: true,
  parcelTemplate: true,
  allocations: {
    include: {
      inventory: {
        select: {
          id: true,
          name: true,
          branchId: true,
          branch: { select: { id: true, name: true } },
        },
      },
    },
  },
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
    await lockProjectParcels(id, tx);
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
        const allocations = await tx.projectParcelAllocation.findFirst({
          where: { projectParcelId: { in: toDelete.map((parcel) => parcel.id) } },
          select: { id: true },
        });
        if (allocations) {
          throw new Error("Project parcels with inventory allocations cannot be removed");
        }
        await tx.projectParcel.deleteMany({
          where: { projectId: id, parcelTemplateId: { in: toDelete.map((p) => p.parcelTemplateId) } },
        });
      }

      // Upsert incoming parcels
      for (const parcel of data.parcels) {
        const existing = existingMap.get(parcel.parcelTemplateId.toString());
        
        if (existing) {
          const allocationTotals = await tx.projectParcelAllocation.aggregate({
            where: { projectParcelId: existing.id },
            _sum: { availableQuantity: true, beneficiariesCount: true },
          });
          const totalAvailable = allocationTotals._sum.availableQuantity ?? 0;
          const totalBeneficiaries = allocationTotals._sum.beneficiariesCount ?? 0;
          const status = existing.status === ProjectParcelStatus.CANCELLED
            ? ProjectParcelStatus.CANCELLED
            : totalBeneficiaries >= parcel.targetQuantity
              ? ProjectParcelStatus.COMPLETED
              : totalAvailable > 0
                ? ProjectParcelStatus.ACTIVE
                : totalBeneficiaries > 0
                  ? ProjectParcelStatus.PAUSED
                  : ProjectParcelStatus.PENDING;
          await tx.projectParcel.update({
            where: { projectId_parcelTemplateId: { projectId: id, parcelTemplateId: parcel.parcelTemplateId } },
            data: {
              targetQuantity: parcel.targetQuantity,
              status,
            },
          });
        } else {
          // New parcel added to project
          await tx.projectParcel.create({
            data: {
              projectId: id,
              parcelTemplateId: parcel.parcelTemplateId,
              targetQuantity: parcel.targetQuantity,
              status: "PENDING",
            },
          });
        }
      }
    }

    if (data.status === ProjectStatus.CANCELLED) {
      await tx.projectParcel.updateMany({
        where: { projectId: id },
        data: { status: ProjectParcelStatus.CANCELLED },
      });
      await tx.projectParcelAllocation.updateMany({
        where: { projectParcel: { projectId: id } },
        data: { availableQuantity: 0 },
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
  inventoryBranchId?: bigint,
) =>
  tx.projectParcel.findUnique({
    where: { projectId_parcelTemplateId: { projectId, parcelTemplateId } },
    include: {
      ...parcelDetailsInclude,
      allocations: {
        ...parcelDetailsInclude.allocations,
        ...(inventoryBranchId !== undefined && {
          where: { inventory: { branchId: inventoryBranchId } },
        }),
      },
    },
  });

export const findProjectParcels = async (
  projectId: bigint,
  inventoryBranchId?: bigint,
  tx: Prisma.TransactionClient | typeof prisma = prisma,
) =>
  tx.projectParcel.findMany({
    where: { projectId },
    include: {
      ...parcelDetailsInclude,
      allocations: {
        ...parcelDetailsInclude.allocations,
        ...(inventoryBranchId !== undefined && {
          where: { inventory: { branchId: inventoryBranchId } },
        }),
      },
    },
    orderBy: { id: "asc" },
  });

export const findInventoryStocks = async (
  allocations: { inventoryId: bigint; parcelTemplateId: bigint }[],
  tx: Prisma.TransactionClient | typeof prisma = prisma,
) => {
  if (allocations.length === 0) return [];
  return tx.inventoryParcel.findMany({
    where: {
      OR: allocations.map(({ inventoryId, parcelTemplateId }) => ({
        inventoryId,
        parcelTemplateId,
      })),
    },
  });
};

export const lockParcel = async (
  projectId: bigint,
  parcelTemplateId: bigint,
  tx: Prisma.TransactionClient | typeof prisma,
) =>
  tx.$queryRaw<{ id: bigint }[]>`
    SELECT "id"
    FROM "project_parcels"
    WHERE "project_id" = ${projectId} AND "parcel_template_id" = ${parcelTemplateId}
    FOR UPDATE
  `;

export const lockProjectParcels = async (
  projectId: bigint,
  tx: Prisma.TransactionClient | typeof prisma,
) =>
  tx.$queryRaw<{ id: bigint }[]>`
    SELECT "id"
    FROM "project_parcels"
    WHERE "project_id" = ${projectId}
    ORDER BY "id"
    FOR UPDATE
  `;

export const lockDistributionRows = async (
  projectId: bigint,
  parcelTemplateIds: bigint[],
  branchId: bigint,
  tx: Prisma.TransactionClient,
) => {
  if (parcelTemplateIds.length === 0) return;
  const projectParcels = await tx.$queryRaw<{ id: bigint }[]>`
    SELECT "id"
    FROM "project_parcels"
    WHERE "project_id" = ${projectId}
      AND "parcel_template_id" IN (${Prisma.join(parcelTemplateIds)})
    ORDER BY "id"
    FOR UPDATE
  `;
  if (projectParcels.length === 0) return;
  await tx.$queryRaw`
    SELECT allocation."id"
    FROM "project_parcel_allocations" AS allocation
    JOIN "project_parcels" AS project_parcel
      ON project_parcel."id" = allocation."project_parcel_id"
    JOIN "inventories" AS inventory ON inventory."id" = allocation."inventory_id"
    JOIN "inventory_parcels" AS stock
      ON stock."inventory_id" = allocation."inventory_id"
     AND stock."parcel_template_id" = project_parcel."parcel_template_id"
    WHERE allocation."project_parcel_id" IN (${Prisma.join(projectParcels.map((parcel) => parcel.id))})
      AND inventory."branch_id" = ${branchId}
    ORDER BY allocation."project_parcel_id", allocation."inventory_id"
    FOR UPDATE OF allocation, stock
  `;
};

export const recalculateParcelStatus = async (
  projectParcelId: bigint,
  tx: Prisma.TransactionClient,
) => {
  const projectParcel = await tx.projectParcel.findUniqueOrThrow({
    where: { id: projectParcelId },
    select: { targetQuantity: true, status: true },
  });
  if (projectParcel.status === ProjectParcelStatus.CANCELLED) return projectParcel.status;
  const totals = await tx.projectParcelAllocation.aggregate({
    where: { projectParcelId },
    _sum: { availableQuantity: true, beneficiariesCount: true },
  });
  const totalAvailable = totals._sum.availableQuantity ?? 0;
  const totalBeneficiaries = totals._sum.beneficiariesCount ?? 0;
  const status = totalBeneficiaries >= projectParcel.targetQuantity
    ? ProjectParcelStatus.COMPLETED
    : totalAvailable === 0
      ? ProjectParcelStatus.PAUSED
      : ProjectParcelStatus.ACTIVE;
  await tx.projectParcel.update({
    where: { id: projectParcelId },
    data: { status },
  });
  return status;
};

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
    await lockProjectParcels(id, tx);
    await tx.projectParcel.updateMany({
      where: { projectId: id },
      data: { status: ProjectParcelStatus.CANCELLED },
    });
    await tx.projectParcelAllocation.updateMany({
      where: { projectParcel: { projectId: id } },
      data: { availableQuantity: 0 },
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
  await lockParcel(projectId, parcelTemplateId, tx);
  await tx.projectParcel.update({
    where: { projectId_parcelTemplateId: { projectId, parcelTemplateId } },
    data: { status: ProjectParcelStatus.CANCELLED },
  });
  const projectParcel = await tx.projectParcel.findUniqueOrThrow({
    where: { projectId_parcelTemplateId: { projectId, parcelTemplateId } },
    select: { id: true },
  });
  await tx.projectParcelAllocation.updateMany({
    where: { projectParcelId: projectParcel.id },
    data: { availableQuantity: 0 },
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