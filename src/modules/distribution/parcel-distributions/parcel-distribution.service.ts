import { parseId } from "../../../common/utils/parseId.js";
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

const forbidden = () => Object.assign(new Error("Forbidden"), { status: 403 });

const requireRole = (actor: AuthUser, ...roles: UserRole[]) => {
  if (!actor.role || !roles.includes(actor.role)) throw forbidden();
};

const getScope = (actor: AuthUser): DistributionFilters => {
  if (actor.role === UserRole.BRANCH_MANAGER || actor.role === UserRole.DISTRIBUTOR) {
    if (!actor.branchId) throw forbidden();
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
  if (!project) throw new Error("Project not found");
  if (
    actor.role === UserRole.PROJECT_MANAGER
    && project.projectManagerId !== parseId(actor.sub)
  ) {
    throw forbidden();
  }
  return { ...getScope(actor), projectId };
};

export const findAll = async (query: ListDistributionsQuery, actor: AuthUser) => {
  requireRole(actor, UserRole.ADMIN, UserRole.INVENTORY_MANAGER, UserRole.BRANCH_MANAGER, UserRole.DISTRIBUTOR);
  return findMany(query, getScope(actor));
};

export const findByProject = async (
  projectId: string,
  query: ListDistributionsQuery,
  actor: AuthUser,
) => {
  requireRole(
    actor,
    UserRole.ADMIN,
    UserRole.BRANCH_MANAGER,
    UserRole.DISTRIBUTOR,
    UserRole.PROJECT_MANAGER,
  );
  return findMany(query, await projectScope(projectId, actor));
};

export const findByDistributor = async (
  distributorIdValue: string,
  query: ListDistributionsQuery,
  actor: AuthUser,
) => {
  requireRole(actor, UserRole.ADMIN, UserRole.INVENTORY_MANAGER, UserRole.BRANCH_MANAGER, UserRole.DISTRIBUTOR);
  const distributorId = parseId(distributorIdValue);
  if (actor.role === UserRole.DISTRIBUTOR && distributorId !== parseId(actor.sub)) throw forbidden();
  return findMany(query, { ...getScope(actor), distributedById: distributorId });
};

export const findOne = async (idValue: string, actor: AuthUser) => {
  requireRole(actor, UserRole.ADMIN, UserRole.INVENTORY_MANAGER, UserRole.BRANCH_MANAGER, UserRole.DISTRIBUTOR);
  const distribution = await distributionRepository.findById(
    parseId(idValue),
    { ...getScope(actor), parcelOnly: true },
  );
  if (!distribution) throw new Error("Distribution record not found");
  return distribution;
};

export const create = async (data: CreateParcelDistributionDto, requestUser: AuthUser) => {
  requireRole(requestUser, UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.DISTRIBUTOR);
  const familyId = parseId(data.familyId);
  const projectId = parseId(data.projectId);
  const parcelTemplateIds = data.parcelTemplateIds.map(parseId);
  if (new Set(parcelTemplateIds.map((id) => id.toString())).size !== parcelTemplateIds.length) {
    throw new Error("Duplicate parcel templates are not allowed");
  }

  return parcelDistributionRepository.withTransaction(async (tx) => {
    const family = await familyService.getFamilyForDistribution(familyId.toString());
    if (!family) throw new Error("Family not found");

    const branchScope = getScope(requestUser).branchId;
    if (branchScope !== undefined && family.branchId !== branchScope) {
      throw new Error("You can only distribute aid to families within your own branch");
    }

    const project = await parcelDistributionRepository.findProjectForDistribution(projectId, tx);
    if (!project) throw new Error("Project not found");
    if (project.status !== ProjectStatus.ACTIVE) {
      throw new Error("Only active projects can distribute parcels");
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

      if (await parcelDistributionRepository.findExistingReceipt(
        familyId,
        projectId,
        projectParcel.id,
        tx,
      )) {
        throw new Error("This family has already received a selected parcel for this project");
      }
    }

    const distribution = await parcelDistributionRepository.createDistribution({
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
    }, tx);

    for (const parcelTemplateId of parcelTemplateIds) {
      const allocation = allocationByTemplate.get(parcelTemplateId.toString());
      const projectParcel = projectParcelByTemplate.get(parcelTemplateId.toString());
      if (!allocation || !projectParcel) throw new Error("Project parcel allocation was not selected");

      const inventoryDecrement = await parcelDistributionRepository.decrementInventoryStock(
        allocation.inventoryId,
        parcelTemplateId,
        tx,
      );
      if (inventoryDecrement.count !== 1) throw new Error("No inventory stock remains for the selected parcel");

      const allocationDecrement = await parcelDistributionRepository.decrementAllocation(allocation.id, tx);
      if (allocationDecrement.count !== 1) {
        throw new Error("No project-allocated stock remains for the selected parcel");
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

