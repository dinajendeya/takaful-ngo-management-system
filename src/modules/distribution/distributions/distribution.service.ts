import type { Prisma } from "../../../generated/prisma/client.js";
import { PrincipalType, type AuthUser } from "../../../common/types/auth-user.js";
import { AppError } from "../../../common/utils/AppError.js";
import { parseId } from "../../../common/utils/parseId.js";
import { buildPaginationMeta, getPagination } from "../../../common/utils/pagination.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import { prisma } from "../../../lib/prisma.js";
import * as distributionRepository from "./distribution.repository.js";
import type { DistributionType, ListDistributionsQuery } from "./distribution.types.js";

const typeWhere = (type: DistributionType): Prisma.DistributionWhereInput =>
  type === "MONETARY"
    ? { receivedMonetaries: { some: {} } }
    : { receivedParcels: { some: {} } };

const familyWhere = (familyId: bigint): Prisma.DistributionWhereInput => ({
  OR: [
    { receivedParcels: { some: { familyId } } },
    { receivedMonetaries: { some: { familyId } } },
  ],
});

const getAuthorizationScope = (actor: AuthUser): Prisma.DistributionWhereInput => {
  if (actor.principalType === PrincipalType.FAMILY) {
    return familyWhere(parseId(actor.sub));
  }

  switch (actor.role) {
    case UserRole.ADMIN:
      return {};
    case UserRole.FINANCE_MANAGER:
      return typeWhere("MONETARY");
    case UserRole.INVENTORY_MANAGER:
      return typeWhere("PARCEL");
    case UserRole.BRANCH_MANAGER:
      if (!actor.branchId) throw new AppError("Forbidden", 403);
      return { branchId: parseId(actor.branchId) };
    case UserRole.DISTRIBUTOR:
      return { distributedById: parseId(actor.sub) };
    case UserRole.PROJECT_MANAGER:
      return { project: { projectManagerId: parseId(actor.sub) } };
    default:
      throw new AppError("Forbidden", 403);
  }
};

const getQueryFilters = (query: ListDistributionsQuery): Prisma.DistributionWhereInput => {
  const filters: Prisma.DistributionWhereInput[] = [];
  if (query.type) filters.push(typeWhere(query.type));
  if (query.projectId) filters.push({ projectId: parseId(query.projectId) });
  if (query.distributorId) filters.push({ distributedById: parseId(query.distributorId) });
  if (query.branchId) filters.push({ branchId: parseId(query.branchId) });
  if (query.familyId) filters.push(familyWhere(parseId(query.familyId)));
  if (query.startDate || query.endDate) {
    filters.push({
      distributedAt: {
        ...(query.startDate && { gte: query.startDate }),
        ...(query.endDate && { lte: query.endDate }),
      },
    });
  }
  return { AND: filters };
};

const getResponseFamilyId = (query: ListDistributionsQuery, actor: AuthUser) => {
  if (actor.principalType === PrincipalType.FAMILY) return parseId(actor.sub);
  return query.familyId ? parseId(query.familyId) : undefined;
};

export const list = async (query: ListDistributionsQuery, actor: AuthUser) => {
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const where: Prisma.DistributionWhereInput = {
    // Keep user filters separate so they can only narrow the actor's authorized scope.
    AND: [getAuthorizationScope(actor), getQueryFilters(query)],
  };
  const familyId = getResponseFamilyId(query, actor);
  const [data, total] = await Promise.all([
    distributionRepository.findMany(where, skip, take, familyId),
    distributionRepository.count(where),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

export const getById = async (idValue: string, actor: AuthUser) => {
  const id = parseId(idValue);
  const authorizationScope = getAuthorizationScope(actor);
  const familyId = actor.principalType === PrincipalType.FAMILY ? parseId(actor.sub) : undefined;
  const distribution = await distributionRepository.findById(
    id,
    authorizationScope,
    prisma,
    familyId,
  );
  if (distribution) return distribution;
  if (!(await distributionRepository.exists(id))) {
    throw new AppError("Distribution record not found", 404);
  }
  throw new AppError("Forbidden", 403);
};
