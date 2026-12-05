import { parseId } from "../../../common/utils/parseId.js";
import * as distributionRepository from "./distribution.repository.js";
import * as projectRepository from "../projects/project.repository.js";
import * as familyService from "../../family/family/family.service.js";
import type { CreateDistributionDto, CreateDistributionData, ListDistributionsQuery } from "./distribution.types.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { AuditAction, AuditEntityType, ProjectStatus, ProjectParcelStatus, UserRole } from "../../../generated/prisma/enums.js";
import { prisma } from "../../../lib/prisma.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { getPagination, buildPaginationMeta } from "../../../common/utils/pagination.js";

export const create = async (data: CreateDistributionDto, requestUser: AuthUser) =>
  prisma.$transaction(async (tx) => {
    const familyId = parseId(data.familyId);
    const projectId = parseId(data.projectId);
    const parcelTemplateIds = data.parcelTemplateIds.map(parseId);
    if (new Set(parcelTemplateIds.map((id) => id.toString())).size !== parcelTemplateIds.length) {
      throw new Error("Duplicate parcel templates are not allowed");
    }

    const family = await familyService.getFamilyForDistribution(familyId.toString());
    if (!family) throw new Error("Family not found");

    if (requestUser.role === UserRole.BRANCH_MANAGER || requestUser.role === UserRole.DISTRIBUTOR) {
      if (!requestUser.branchId || family.branchId.toString() !== requestUser.branchId) {
        throw new Error("You can only distribute aid to families within your own branch");
      }
    }

    const project = await tx.project.findUnique({ where: { id: projectId }, select: { id: true, status: true } });
    if (!project) throw new Error("Project not found");
    if (project.status !== ProjectStatus.ACTIVE) throw new Error("Only active projects can distribute parcels");

    await projectRepository.lockDistributionRows(projectId, parcelTemplateIds, family.branchId, tx);
    const oldProjectParcels = await Promise.all(
      parcelTemplateIds.map((parcelTemplateId) =>
        projectRepository.findParcel(projectId, parcelTemplateId, tx),
      ),
    );
    const projectParcels = await tx.projectParcel.findMany({
      where: { projectId, parcelTemplateId: { in: parcelTemplateIds } },
      include: {
        allocations: {
          where: { inventory: { branchId: family.branchId } },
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
    const projectParcelByTemplate = new Map(
      projectParcels.map((projectParcel) => [projectParcel.parcelTemplateId.toString(), projectParcel]),
    );
    const oldInventoryStocks = [];
    const allocationByTemplate = new Map<string, { id: bigint; projectParcelId: bigint; inventoryId: bigint }>();

    for (const parcelTemplateId of parcelTemplateIds) {
      const projectParcel = projectParcelByTemplate.get(parcelTemplateId.toString());
      if (!projectParcel) throw new Error("This parcel is not part of the selected project");
      if (projectParcel.status !== ProjectParcelStatus.ACTIVE) throw new Error("A selected parcel is not active");

      const allocation = projectParcel.allocations.find((candidate) =>
        candidate.availableQuantity > 0
        && candidate.inventory.inventoryParcels.some((stock) =>
          stock.parcelTemplateId === parcelTemplateId && stock.quantity > 0,
        ),
      );
      if (!allocation) throw new Error("No available parcels in this branch's inventories");
      const inventoryStock = allocation.inventory.inventoryParcels.find(
        (stock) => stock.parcelTemplateId === parcelTemplateId,
      );
      if (!inventoryStock) throw new Error("Inventory parcel stock was not found");
      oldInventoryStocks.push(inventoryStock);
      allocationByTemplate.set(parcelTemplateId.toString(), {
        id: allocation.id,
        projectParcelId: projectParcel.id,
        inventoryId: allocation.inventoryId,
      });

      const existingReceipt = await tx.familyReceivedParcel.findFirst({
        where: {
          familyId,
          allocation: { projectParcelId: projectParcel.id },
          distribution: { projectId },
        },
        select: { id: true },
      });
      if (existingReceipt) throw new Error("This family has already received a selected parcel for this project");
    }

    const createData: CreateDistributionData = {
      familyId,
      branchId: family.branchId,
      projectId,
      projectParcelAllocationIds: parcelTemplateIds.map((parcelTemplateId) => {
        const allocation = allocationByTemplate.get(parcelTemplateId.toString());
        if (!allocation) throw new Error("Project parcel allocation was not selected");
        return allocation.id;
      }),
      distributedById: parseId(requestUser.sub),
      ...(data.notes !== undefined && { notes: data.notes }),
    };
    const distribution = await distributionRepository.create(createData, tx);

    for (const parcelTemplateId of parcelTemplateIds) {
      const allocation = allocationByTemplate.get(parcelTemplateId.toString());
      const projectParcel = projectParcelByTemplate.get(parcelTemplateId.toString());
      if (!allocation || !projectParcel) throw new Error("Project parcel allocation was not selected");

      const inventoryDecrement = await tx.inventoryParcel.updateMany({
        where: {
          inventoryId: allocation.inventoryId,
          parcelTemplateId,
          quantity: { gt: 0 },
        },
        data: { quantity: { decrement: 1 } },
      });
      if (inventoryDecrement.count !== 1) throw new Error("No inventory stock remains for the selected parcel");

      const allocationDecrement = await tx.projectParcelAllocation.updateMany({
        where: { id: allocation.id, availableQuantity: { gt: 0 } },
        data: {
          availableQuantity: { decrement: 1 },
          beneficiariesCount: { increment: 1 },
        },
      });
      if (allocationDecrement.count !== 1) throw new Error("No project-allocated stock remains for the selected parcel");
      await projectRepository.recalculateParcelStatus(projectParcel.id, tx);
    }

    const parcels = await tx.projectParcel.findMany({
      where: { projectId },
      select: { status: true },
    });
    const projectStatus = projectRepository.evaluateProjectStatus(parcels.map((parcel) => parcel.status));
    await tx.project.update({ where: { id: projectId }, data: { status: projectStatus } });

    const newProjectParcels = await projectRepository.findProjectParcels(projectId, undefined, tx);
    const newInventoryStocks = await tx.inventoryParcel.findMany({
      where: {
        OR: oldInventoryStocks.map((stock) => ({
          inventoryId: stock.inventoryId,
          parcelTemplateId: stock.parcelTemplateId,
        })),
      },
    });
    await recordAudit({
      userId: parseId(requestUser.sub),
      principalType: requestUser.principalType,
      action: AuditAction.DISTRIBUTE,
      entityType: AuditEntityType.DISTRIBUTION,
      entityId: parseId(distribution.id.toString()),
      oldValues: {
        projectStatus: project.status,
        projectParcels: oldProjectParcels,
        inventoryStocks: oldInventoryStocks,
      },
      newValues: {
        distribution: distribution,
        projectStatus,
        projectParcels: newProjectParcels,
        inventoryStocks: newInventoryStocks,
      },
    }, tx);

    return distribution;
  });

export const list = async (query: ListDistributionsQuery, requestUser: AuthUser) => {
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const filters = {
    ...((requestUser.role === UserRole.BRANCH_MANAGER || requestUser.role === UserRole.DISTRIBUTOR) && requestUser.branchId
      ? { branchId: parseId(requestUser.branchId) }
      : {}),
    ...(query.projectId && { projectId: parseId(query.projectId) }),
  };
  const [data, total] = await Promise.all([
    distributionRepository.findMany(filters, skip, take),
    distributionRepository.count(filters),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

export const getById = async (id: string, requestUser: AuthUser) => {
  const distribution = await distributionRepository.findById(parseId(id));
  if (!distribution) throw new Error("Distribution record not found");
  if ((requestUser.role === UserRole.BRANCH_MANAGER || requestUser.role === UserRole.DISTRIBUTOR) && distribution.branchId.toString() !== requestUser.branchId) {
    throw new Error("Unauthorized to view this distribution");
  }
  return distribution;
};
