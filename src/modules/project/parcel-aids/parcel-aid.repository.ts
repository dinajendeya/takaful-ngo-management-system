import { Prisma } from "../../../generated/prisma/client.js";
import type { ProjectParcelStatus as ProjectParcelState, ProjectStatus as ProjectState } from "../../../generated/prisma/enums.js";
import { ProjectParcelStatus, ProjectStatus } from "../../../generated/prisma/enums.js";
import { prisma } from "../../../lib/prisma.js";
import { recordAudit } from "../../../common/utils/audit.js";

type DbClient = Prisma.TransactionClient | typeof prisma;

const projectRelations = {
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

export const withTransaction = <T>(work: (tx: Prisma.TransactionClient) => Promise<T>) =>
  prisma.$transaction(work);

export const findProject = async (id: bigint, tx: DbClient = prisma) =>
  tx.project.findUnique({
    where: { id },
    select: { id: true, projectManagerId: true },
  });

export const findParcel = async (
  projectId: bigint,
  parcelTemplateId: bigint,
  tx: DbClient = prisma,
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

export const findParcelWithInventoryStock = async (
  projectId: bigint,
  parcelTemplateId: bigint,
  inventoryBranchId?: bigint,
) => {
  const parcel = await findParcel(projectId, parcelTemplateId, prisma, inventoryBranchId);
  if (!parcel) return null;
  const stockByKey = new Map(
    (await findInventoryStocks(
      parcel.allocations.map((allocation) => ({
        inventoryId: allocation.inventoryId,
        parcelTemplateId,
      })),
    )).map((stock) => [`${stock.inventoryId}:${stock.parcelTemplateId}`, stock]),
  );
  return {
    ...parcel,
    allocations: parcel.allocations.map((allocation) => ({
      ...allocation,
      inventoryStock: stockByKey.get(`${allocation.inventoryId}:${parcelTemplateId}`) ?? null,
    })),
  };
};

export const findProjectParcels = async (
  projectId: bigint,
  inventoryBranchId?: bigint,
  tx: DbClient = prisma,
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

export const findProjectParcelsWithInventoryStock = async (
  projectId: bigint,
  inventoryBranchId?: bigint,
) => {
  const parcels = await findProjectParcels(projectId, inventoryBranchId);
  const inventoryStocks = await findInventoryStocks(
    parcels.flatMap((parcel) =>
      parcel.allocations.map((allocation) => ({
        inventoryId: allocation.inventoryId,
        parcelTemplateId: parcel.parcelTemplateId,
      })),
    ),
  );
  const stockByKey = new Map(
    inventoryStocks.map((stock) => [`${stock.inventoryId}:${stock.parcelTemplateId}`, stock]),
  );
  return parcels.map((parcel) => ({
    ...parcel,
    allocations: parcel.allocations.map((allocation) => ({
      ...allocation,
      inventoryStock: stockByKey.get(`${allocation.inventoryId}:${parcel.parcelTemplateId}`) ?? null,
    })),
  }));
};

export const findInventoryStocks = async (
  allocations: { inventoryId: bigint; parcelTemplateId: bigint }[],
  tx: DbClient = prisma,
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

export const createTargets = async (
  projectId: bigint,
  targets: { parcelTemplateId: bigint; targetQuantity: number }[],
  tx: DbClient,
) => {
  if (targets.length === 0) return;
  await tx.projectParcel.createMany({
    data: targets.map((target) => ({
      projectId,
      parcelTemplateId: target.parcelTemplateId,
      targetQuantity: target.targetQuantity,
      status: ProjectParcelStatus.PENDING,
    })),
  });
};

export const lockParcel = async (
  projectId: bigint,
  parcelTemplateId: bigint,
  tx: Prisma.TransactionClient,
) =>
  tx.$queryRaw<{ id: bigint }[]>`
    SELECT "id"
    FROM "project_parcels"
    WHERE "project_id" = ${projectId} AND "parcel_template_id" = ${parcelTemplateId}
    FOR UPDATE
  `;

export const lockProjectParcels = async (
  projectId: bigint,
  tx: Prisma.TransactionClient,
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

export const findParcelsForDistribution = async (
  projectId: bigint,
  parcelTemplateIds: bigint[],
  branchId: bigint,
  tx: Prisma.TransactionClient,
) =>
  tx.projectParcel.findMany({
    where: { projectId, parcelTemplateId: { in: parcelTemplateIds } },
    include: {
      allocations: {
        where: { inventory: { branchId } },
        include: {
          inventory: {
            include: {
              inventoryParcels: {
                where: { parcelTemplateId: { in: parcelTemplateIds } },
              },
            },
          },
        },
        orderBy: { inventoryId: "asc" },
      },
    },
  });

export const findExistingReceipt = async (
  familyId: bigint,
  projectId: bigint,
  projectParcelId: bigint,
  tx: Prisma.TransactionClient,
) =>
  tx.familyReceivedParcel.findFirst({
    where: {
      familyId,
      allocation: { projectParcelId },
      distribution: { projectId },
    },
    select: { id: true },
  });

export const findForInventoryAllocation = async (
  projectId: bigint,
  parcelTemplateId: bigint,
  tx: Prisma.TransactionClient,
) => {
  await lockParcel(projectId, parcelTemplateId, tx);
  return tx.projectParcel.findUnique({
    where: { projectId_parcelTemplateId: { projectId, parcelTemplateId } },
    select: { id: true, status: true },
  });
};

export const calculateAllocatedQuantity = async (
  inventoryId: bigint,
  parcelTemplateId: bigint,
  tx: Prisma.TransactionClient,
) => {
  const allocation = await tx.projectParcelAllocation.aggregate({
    where: {
      inventoryId,
      projectParcel: { is: { parcelTemplateId } },
    },
    _sum: { availableQuantity: true },
  });
  return allocation._sum.availableQuantity ?? 0;
};

export const addInventoryAllocation = async (
  projectParcelId: bigint,
  inventoryId: bigint,
  quantity: number,
  tx: Prisma.TransactionClient,
) => {
  await tx.projectParcelAllocation.upsert({
    where: { projectParcelId_inventoryId: { projectParcelId, inventoryId } },
    update: { availableQuantity: { increment: quantity } },
    create: { projectParcelId, inventoryId, availableQuantity: quantity },
  });
  await tx.projectParcel.update({
    where: { id: projectParcelId },
    data: { status: ProjectParcelStatus.ACTIVE },
  });
};

export const receiveDonationAllocation = addInventoryAllocation;

export const decrementInventoryStock = async (
  inventoryId: bigint,
  parcelTemplateId: bigint,
  tx: Prisma.TransactionClient,
) =>
  tx.inventoryParcel.updateMany({
    where: { inventoryId, parcelTemplateId, quantity: { gt: 0 } },
    data: { quantity: { decrement: 1 } },
  });

export const decrementAllocation = async (
  allocationId: bigint,
  tx: Prisma.TransactionClient,
) =>
  tx.projectParcelAllocation.updateMany({
    where: { id: allocationId, availableQuantity: { gt: 0 } },
    data: {
      availableQuantity: { decrement: 1 },
      beneficiariesCount: { increment: 1 },
    },
  });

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
  await tx.projectParcel.update({ where: { id: projectParcelId }, data: { status } });
  return status;
};

export const evaluateProjectStatus = (statuses: ProjectParcelState[]): ProjectState => {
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

export const findStatuses = async (projectId: bigint, tx: DbClient) =>
  tx.projectParcel.findMany({ where: { projectId }, select: { status: true } });

export const setProjectStatus = async (
  projectId: bigint,
  status: ProjectState,
  tx: DbClient,
) =>
  tx.project.update({ where: { id: projectId }, data: { status } });

export const syncTargets = async (
  projectId: bigint,
  targets: { parcelTemplateId: bigint; targetQuantity: number }[],
  tx: Prisma.TransactionClient,
  alreadyLocked = false,
) => {
  if (!alreadyLocked) await lockProjectParcels(projectId, tx);
  const existingParcels = await tx.projectParcel.findMany({ where: { projectId } });
  const existingMap = new Map(existingParcels.map((parcel) => [parcel.parcelTemplateId.toString(), parcel]));
  const incomingIds = new Set(targets.map((target) => target.parcelTemplateId.toString()));
  const toDelete = existingParcels.filter((parcel) => !incomingIds.has(parcel.parcelTemplateId.toString()));

  if (toDelete.length > 0) {
    const allocations = await tx.projectParcelAllocation.findFirst({
      where: { projectParcelId: { in: toDelete.map((parcel) => parcel.id) } },
      select: { id: true },
    });
    if (allocations) throw new Error("Project parcels with inventory allocations cannot be removed");
    await tx.projectParcel.deleteMany({
      where: { projectId, parcelTemplateId: { in: toDelete.map((parcel) => parcel.parcelTemplateId) } },
    });
  }

  for (const target of targets) {
    const existing = existingMap.get(target.parcelTemplateId.toString());
    if (!existing) {
      await tx.projectParcel.create({
        data: {
          projectId,
          parcelTemplateId: target.parcelTemplateId,
          targetQuantity: target.targetQuantity,
          status: ProjectParcelStatus.PENDING,
        },
      });
      continue;
    }

    const totals = await tx.projectParcelAllocation.aggregate({
      where: { projectParcelId: existing.id },
      _sum: { availableQuantity: true, beneficiariesCount: true },
    });
    const totalAvailable = totals._sum.availableQuantity ?? 0;
    const totalBeneficiaries = totals._sum.beneficiariesCount ?? 0;
    const status = existing.status === ProjectParcelStatus.CANCELLED
      ? ProjectParcelStatus.CANCELLED
      : totalBeneficiaries >= target.targetQuantity
        ? ProjectParcelStatus.COMPLETED
        : totalAvailable > 0
          ? ProjectParcelStatus.ACTIVE
          : totalBeneficiaries > 0
            ? ProjectParcelStatus.PAUSED
            : ProjectParcelStatus.PENDING;
    await tx.projectParcel.update({
      where: { projectId_parcelTemplateId: { projectId, parcelTemplateId: target.parcelTemplateId } },
      data: { targetQuantity: target.targetQuantity, status },
    });
  }

  const parcels = await findStatuses(projectId, tx);
  return evaluateProjectStatus(parcels.map((parcel) => parcel.status));
};

export const cancelProjectTargets = async (
  projectId: bigint,
  tx: Prisma.TransactionClient,
) => {
  await lockProjectParcels(projectId, tx);
  await tx.projectParcel.updateMany({
    where: { projectId },
    data: { status: ProjectParcelStatus.CANCELLED },
  });
  await tx.projectParcelAllocation.updateMany({
    where: { projectParcel: { projectId } },
    data: { availableQuantity: 0 },
  });
};

export const cancelTarget = async (
  projectId: bigint,
  parcelTemplateId: bigint,
  tx: Prisma.TransactionClient,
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
  const parcels = await findStatuses(projectId, tx);
  const status = evaluateProjectStatus(parcels.map((parcel) => parcel.status));
  await tx.project.update({ where: { id: projectId }, data: { status } });
  return tx.project.findUniqueOrThrow({
    where: { id: projectId },
    include: projectRelations,
  });
};

export const recordParcelAidAudit = async (
  data: Parameters<typeof recordAudit>[0],
  tx: Prisma.TransactionClient,
) => recordAudit(data, tx);

