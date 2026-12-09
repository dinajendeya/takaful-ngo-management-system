import { parseId } from "../../../common/utils/parseId.js";
import { AppError } from "../../../common/utils/AppError.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import * as distributionRepository from "./distribution.repository.js";
import type { DistributionFilters, ListDistributionsQuery } from "./distribution.types.js";
import { getPagination, buildPaginationMeta } from "../../../common/utils/pagination.js";

const getScope = (actor: AuthUser): DistributionFilters => {
  if (actor.role === UserRole.BRANCH_MANAGER || actor.role === UserRole.DISTRIBUTOR) {
    if (!actor.branchId) throw new AppError("Forbidden", 403);
    return {
      branchId: parseId(actor.branchId),
      ...(actor.role === UserRole.DISTRIBUTOR && {
        distributedById: parseId(actor.sub),
      }),
    };
  }
  if (actor.role === UserRole.PROJECT_MANAGER) {
    return { projectManagerId: parseId(actor.sub) };
  }
  return {};
};

const list = async (
  query: ListDistributionsQuery,
  filters: DistributionFilters,
) => {
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const [data, total] = await Promise.all([
    distributionRepository.findMany(filters, skip, take),
    distributionRepository.count(filters),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

export const findAll = async (query: ListDistributionsQuery, actor: AuthUser) => {
  return list(query, getScope(actor));
};

export const findByProject = async (
  projectIdValue: string,
  query: ListDistributionsQuery,
  actor: AuthUser,
) => {
  const projectId = parseId(projectIdValue);
  const project = await distributionRepository.findProject(projectId);
  if (!project) throw new AppError("Project not found", 404);
  if (
    actor.role === UserRole.PROJECT_MANAGER
    && project.projectManagerId !== parseId(actor.sub)
  ) {
    throw new AppError("Forbidden", 403);
  }
  return list(query, { ...getScope(actor), projectId });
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
  return list(query, { ...getScope(actor), distributedById: distributorId });
};

