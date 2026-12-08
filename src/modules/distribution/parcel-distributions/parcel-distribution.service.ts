import { parseId } from "../../../common/utils/parseId.js";
import { AppError } from "../../../common/utils/AppError.js";
import { getPagination, buildPaginationMeta } from "../../../common/utils/pagination.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import {
  AuditAction,
  AuditEntityType,
  ProjectParcelStatus,
  ProjectStatus,
  UserRole,
} from "../../../generated/prisma/enums.js";
import * as distributionRepository from "../distributions/distribution.repository.js";
import * as parcelDistributionRepository from "./parcel-distribution.repository.js";
import * as familyService from "../../family/families/family.service.js";
import type { CreateParcelDistributionDto } from "./parcel-distribution.types.js";
import type { DistributionFilters, ListDistributionsQuery } from "../distributions/distribution.types.js";

const getScope = (actor: AuthUser): DistributionFilters => {
  if (actor.role === UserRole.BRANCH_MANAGER || actor.role === UserRole.DISTRIBUTOR) {
    if (!actor.branchId) throw new AppError("Forbidden", 403);
    return {
      branchId: parseId(actor.branchId),
      ...(actor.role === UserRole.DISTRIBUTOR && { distributedById: parseId(actor.sub) }),
    };
  }
  return {};
};

const findMany = async (
  query: ListDistributionsQuery,
  filters: DistributionFilters,
) => {
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const where = { ...filters, parcelOnly: true };
  const [data, total] = await Promise.all([
    distributionRepository.findMany(where, skip, take),
    distributionRepository.count(where),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

const projectScope = async (
  projectIdValue: string,
  actor: AuthUser,
): Promise<DistributionFilters> => {
  const projectId = parseId(projectIdValue);
  const project = await distributionRepository.findProject(projectId);
  if (!project) throw new AppError("Project not found", 404);
  if (
    actor.role === UserRole.PROJECT_MANAGER
    && project.projectManagerId !== parseId(actor.sub)
  ) {
    throw new AppError("Forbidden", 403);
  }
  return { ...getScope(actor), projectId };
};

export const findAll = async (query: ListDistributionsQuery, actor: AuthUser) => {
  return findMany(query, getScope(actor));
};

export const findByProject = async (
  projectId: string,
  query: ListDistributionsQuery,
  actor: AuthUser,
) => {
  return findMany(query, await projectScope(projectId, actor));
};

export const findByDistributor = async (
  distributorIdValue: string,
  query: ListDistributionsQuery,
  actor: AuthUser,
) => {
  const distributorId = parseId(distributorIdValue);
  if (actor.role === UserRole.DISTRIBUTOR && distributorId !== parseId(actor.sub)) {
    throw new AppError("Forbidden", 403);
  }
  return findMany(query, { ...getScope(actor), distributedById: distributorId });
};

export const findOne = async (idValue: string, actor: AuthUser) => {
  const distribution = await distributionRepository.findById(
    parseId(idValue),
    { ...getScope(actor), parcelOnly: true },
  );
  if (!distribution) throw new AppError("Distribution record not found", 404);
  return distribution;
};

export const create = async (data: CreateParcelDistributionDto, requestUser: AuthUser) => {
  const familyId = parseId(data.familyId);
  const projectId = parseId(data.projectId);
  const parcelTemplateIds = data.parcelTemplateIds.map(parseId);

  return parcelDistributionRepository.withTransaction(async (tx) => {
    const family = await familyService.getFamilyForDistribution(familyId.toString());
    if (!family) throw new AppError("Family not found", 404);

    const branchScope = getScope(requestUser).branchId;
    if (branchScope !== undefined && family.branchId !== branchScope) {
      throw new AppError("Forbidden", 403);
    }

    const project = await parcelDistributionRepository.findProjectForDistribution(projectId, tx);
    if (!project) throw new AppError("Project not found", 404);
    if (project.status !== ProjectStatus.ACTIVE) {
      throw new AppError("Only active projects can distribute parcels", 400);
    }

    await parcelDistributionRepository.lockDistributionRows(projectId, parcelTemplateIds, family.branchId, tx);
    const oldProjectParcels = await Promise.all(
      parcelTemplateIds.map((parcelTemplateId) =>
        parcelDistributionRepository.findParcel(projectId, parcelTemplateId, tx),
      ),
    );
    const projectParcels = await parcelDistributionRepository.findParcelsForDistribution(
      projectId,
      parcelTemplateIds,
      family.branchId,
      tx,
    );
    const projectParcelByTemplate = new Map(
      projectParcels.map((projectParcel) => [projectParcel.parcelTemplateId.toString(), projectParcel]),
    );
    const oldInventoryStocks = [];
    const allocationByTemplate = new Map<string, { id: bigint; projectParcelId: bigint; inventoryId: bigint }>();

    for (const parcelTemplateId of parcelTemplateIds) {
      const projectParcel = projectParcelByTemplate.get(parcelTemplateId.toString());
      if (!projectParcel) throw new AppError("This parcel is not part of the selected project", 400);
      if (projectParcel.status !== ProjectParcelStatus.ACTIVE) {
        throw new AppError("A selected parcel is not active", 400);
      }

      const allocation = projectParcel.allocations.find((candidate) =>
        candidate.availableQuantity > 0
        && candidate.inventory.inventoryParcels.some((stock) =>
          stock.parcelTemplateId === parcelTemplateId && stock.quantity > 0,
        ),
      );
      if (!allocation) throw new AppError("No available parcels in this branch's inventories", 400);
      const inventoryStock = allocation.inventory.inventoryParcels.find(
        (stock) => stock.parcelTemplateId === parcelTemplateId,
      );
      if (!inventoryStock) throw new AppError("Inventory parcel stock was not found", 500);
      oldInventoryStocks.push(inventoryStock);
      allocationByTemplate.set(parcelTemplateId.toString(), {
        id: allocation.id,
        projectParcelId: projectParcel.id,
        inventoryId: allocation.inventoryId,
      });

      if (await parcelDistributionRepository.findExistingReceipt(
        familyId,
        projectId,
        projectParcel.id,
        tx,
      )) {
        throw new AppError("This family has already received a selected parcel for this project", 400);
      }
    }

    const distribution = await parcelDistributionRepository.createDistribution({
      familyId,
      branchId: family.branchId,
      projectId,
      projectParcelAllocationIds: parcelTemplateIds.map((parcelTemplateId) => {
        const allocation = allocationByTemplate.get(parcelTemplateId.toString());
        if (!allocation) throw new AppError("Project parcel allocation was not selected", 500);
        return allocation.id;
      }),
      distributedById: parseId(requestUser.sub),
      ...(data.notes !== undefined && { notes: data.notes }),
    }, tx);

    for (const parcelTemplateId of parcelTemplateIds) {
      const allocation = allocationByTemplate.get(parcelTemplateId.toString());
      const projectParcel = projectParcelByTemplate.get(parcelTemplateId.toString());
      if (!allocation || !projectParcel) throw new AppError("Project parcel allocation was not selected", 500);

      const inventoryDecrement = await parcelDistributionRepository.decrementInventoryStock(
        allocation.inventoryId,
        parcelTemplateId,
        tx,
      );
      if (inventoryDecrement.count !== 1) {
        throw new AppError("No inventory stock remains for the selected parcel", 400);
      }

      const allocationDecrement = await parcelDistributionRepository.decrementAllocation(allocation.id, tx);
      if (allocationDecrement.count !== 1) {
        throw new AppError("No project-allocated stock remains for the selected parcel", 400);
      }
      await parcelDistributionRepository.recalculateParcelStatus(projectParcel.id, tx);
    }

    const parcelStatuses = await parcelDistributionRepository.findStatuses(projectId, tx);
    const projectStatus = parcelDistributionRepository.evaluateProjectStatus(
      parcelStatuses.map((parcel) => parcel.status),
    );
    await parcelDistributionRepository.setProjectStatus(projectId, projectStatus, tx);

    const newProjectParcels = await parcelDistributionRepository.findProjectParcels(projectId, undefined, tx);
    const newInventoryStocks = await parcelDistributionRepository.findInventoryStocks(
      oldInventoryStocks.map((stock) => ({
        inventoryId: stock.inventoryId,
        parcelTemplateId: stock.parcelTemplateId,
      })),
      tx,
    );
    await distributionRepository.recordDistributionAudit({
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
        distribution,
        projectStatus,
        projectParcels: newProjectParcels,
        inventoryStocks: newInventoryStocks,
      },
    }, tx);

    return distribution;
  });
};

