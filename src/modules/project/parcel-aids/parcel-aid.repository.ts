import { Prisma } from "../../../generated/prisma/client.js";
import type { ProjectParcelStatus as ProjectParcelState, ProjectStatus as ProjectState } from "../../../generated/prisma/enums.js";
import { ProjectParcelStatus, ProjectStatus } from "../../../generated/prisma/enums.js";
import { prisma } from "../../../lib/prisma.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { AppError } from "../../../common/utils/AppError.js";

import type { DbClient } from "../../../common/types/db-client.type.js";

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
    select: { id: true, projectManagerId: true, status: true },
  });

export const findParcel = async (
  projectId: bigint,
  parcelTemplateId: bigint,
  tx: DbClient = prisma,
  inventoryBranchId?: bigint,
) =>
  tx.projectParcelAid.findUnique({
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
  tx.projectParcelAid.findMany({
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
  tx.projectParcelAid.findMany({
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
  return tx.projectParcelAid.findUnique({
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
  await tx.projectParcelAid.update({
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
  const projectParcel = await tx.projectParcelAid.findUniqueOrThrow({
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
    : totalAvailable > 0 || totalBeneficiaries > 0
      ? ProjectParcelStatus.ACTIVE
      : ProjectParcelStatus.PENDING;
  await tx.projectParcelAid.update({ where: { id: projectParcelId }, data: { status } });
  return status;
};

export const evaluateProjectStatus = (statuses: ProjectParcelState[]): ProjectState => {
  if (statuses.length === 0) return ProjectStatus.ACTIVE;
  if (statuses.every((status) => status === ProjectParcelStatus.CANCELLED)) return ProjectStatus.CANCELLED;
  if (statuses.every((status) => status === ProjectParcelStatus.COMPLETED || status === ProjectParcelStatus.CANCELLED)) {
    return ProjectStatus.COMPLETED;
  }
  return ProjectStatus.ACTIVE;
};

export const findStatuses = async (projectId: bigint, tx: DbClient) =>
  tx.projectParcelAid.findMany({ where: { projectId }, select: { status: true } });

export const findParcelTemplate = async (id: bigint, tx: DbClient = prisma) =>
  tx.parcelTemplate.findUnique({ where: { id }, select: { id: true } });

export const findAidById = async (
  projectId: bigint,
  aidId: bigint,
  tx: DbClient = prisma,
  inventoryBranchId?: bigint,
) =>
  tx.projectParcelAid.findFirst({
    where: { id: aidId, projectId },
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

export const findAidByProjectTemplate = async (
  projectId: bigint,
  parcelTemplateId: bigint,
  tx: DbClient = prisma,
) =>
  tx.projectParcelAid.findUnique({
    where: { projectId_parcelTemplateId: { projectId, parcelTemplateId } },
    select: { id: true },
  });

export const findAidByIdWithInventoryStock = async (
  projectId: bigint,
  aidId: bigint,
  inventoryBranchId?: bigint,
) => {
  const aid = await findAidById(projectId, aidId, prisma, inventoryBranchId);
  if (!aid) return null;
  const stocks = await findInventoryStocks(
    aid.allocations.map((allocation) => ({
      inventoryId: allocation.inventoryId,
      parcelTemplateId: aid.parcelTemplateId,
    })),
  );
  const stockByInventoryId = new Map(stocks.map((stock) => [stock.inventoryId.toString(), stock]));
  return {
    ...aid,
    allocations: aid.allocations.map((allocation) => ({
      ...allocation,
      inventoryStock: stockByInventoryId.get(allocation.inventoryId.toString()) ?? null,
    })),
  };
};

export const createAid = async (
  projectId: bigint,
  parcelTemplateId: bigint,
  targetQuantity: number,
  tx: Prisma.TransactionClient,
) =>
  tx.projectParcelAid.create({
    data: { projectId, parcelTemplateId, targetQuantity, status: ProjectParcelStatus.PENDING },
    include: parcelDetailsInclude,
  });

export const lockAid = async (aidId: bigint, tx: Prisma.TransactionClient) =>
  tx.$queryRaw<{ id: bigint }[]>`
    SELECT "id" FROM "project_parcels" WHERE "id" = ${aidId} FOR UPDATE
  `;

export const lockProjectForAidMutation = async (
  projectId: bigint,
  tx: Prisma.TransactionClient,
) =>
  tx.$queryRaw<{ id: bigint }[]>`
    SELECT "id" FROM "projects" WHERE "id" = ${projectId} FOR UPDATE
  `;

export const updateAid = async (
  projectId: bigint,
  aidId: bigint,
  data: { parcelTemplateId?: bigint; targetQuantity?: number },
  tx: Prisma.TransactionClient,
) => {
  const oldAid = await findAidById(projectId, aidId, tx);
  if (!oldAid) throw new AppError("Project parcel aid not found", 404);
  if (
    data.parcelTemplateId !== undefined
    && data.parcelTemplateId !== oldAid.parcelTemplateId
  ) {
    const allocations = await tx.projectParcelAllocation.count({ where: { projectParcelId: aidId } });
    if (allocations > 0) {
      throw new AppError("Parcel template cannot change after inventory has been allocated", 400);
    }
    const duplicate = await findAidByProjectTemplate(projectId, data.parcelTemplateId, tx);
    if (duplicate && duplicate.id !== aidId) {
      throw new AppError("This parcel template already has an aid target for the project", 409);
    }
  }
  const targetQuantity = data.targetQuantity ?? oldAid.targetQuantity;
  const totals = await tx.projectParcelAllocation.aggregate({
    where: { projectParcelId: aidId },
    _sum: { availableQuantity: true, beneficiariesCount: true },
  });
  const available = totals._sum.availableQuantity ?? 0;
  const beneficiaries = totals._sum.beneficiariesCount ?? 0;
  const status = oldAid.status === ProjectParcelStatus.CANCELLED
    ? ProjectParcelStatus.CANCELLED
    : beneficiaries >= targetQuantity
      ? ProjectParcelStatus.COMPLETED
      : available > 0 || beneficiaries > 0
        ? ProjectParcelStatus.ACTIVE
        : ProjectParcelStatus.PENDING;

  const aid = await tx.projectParcelAid.update({
    where: { id: aidId },
    data: {
      ...(data.parcelTemplateId !== undefined && { parcelTemplateId: data.parcelTemplateId }),
      targetQuantity,
      status,
    },
    include: parcelDetailsInclude,
  });
  const projectParcels = await findStatuses(projectId, tx);
  await tx.project.update({
    where: { id: projectId },
    data: { status: evaluateProjectStatus(projectParcels.map((parcel) => parcel.status)) },
  });
  return aid;
};

export const setProjectStatus = async (
  projectId: bigint,
  status: ProjectState,
  tx: DbClient,
) =>
  tx.project.update({ where: { id: projectId }, data: { status } });

export const cancelProjectTargets = async (
  projectId: bigint,
  tx: Prisma.TransactionClient,
) => {
  await lockProjectParcels(projectId, tx);
  await tx.projectParcelAid.updateMany({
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
  await tx.projectParcelAid.update({
    where: { projectId_parcelTemplateId: { projectId, parcelTemplateId } },
    data: { status: ProjectParcelStatus.CANCELLED },
  });
  const projectParcel = await tx.projectParcelAid.findUniqueOrThrow({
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

export const cancelAid = async (
  projectId: bigint,
  aidId: bigint,
  tx: Prisma.TransactionClient,
) => {
  await lockAid(aidId, tx);
  const aid = await findAidById(projectId, aidId, tx);
  if (!aid) throw new AppError("Project parcel aid not found", 404);
  if (aid.status === ProjectParcelStatus.CANCELLED) {
    throw new AppError("Project parcel aid is already cancelled", 400);
  }
  await tx.projectParcelAid.update({
    where: { id: aidId },
    data: { status: ProjectParcelStatus.CANCELLED },
  });
  await tx.projectParcelAllocation.updateMany({
    where: { projectParcelId: aidId },
    data: { availableQuantity: 0 },
  });
  const statuses = await findStatuses(projectId, tx);
  await tx.project.update({
    where: { id: projectId },
    data: { status: evaluateProjectStatus(statuses.map((parcel) => parcel.status)) },
  });
  return findAidById(projectId, aidId, tx);
};

export const recordParcelAidAudit = async (
  data: Parameters<typeof recordAudit>[0],
  tx: Prisma.TransactionClient,
) => recordAudit(data, tx);

