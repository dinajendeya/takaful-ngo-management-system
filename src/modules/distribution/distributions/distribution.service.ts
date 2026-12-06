import { parseId } from "../../../common/utils/parseId.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import * as distributionRepository from "./distribution.repository.js";
import type { DistributionFilters, ListDistributionsQuery } from "./distribution.types.js";
import { getPagination, buildPaginationMeta } from "../../../common/utils/pagination.js";

const forbidden = () => Object.assign(new Error("Forbidden"), { status: 403 });

const requireRole = (actor: AuthUser, ...roles: UserRole[]) => {
  if (!actor.role || !roles.includes(actor.role)) throw forbidden();
};

const getScope = (actor: AuthUser): DistributionFilters => {
  if (actor.role === UserRole.BRANCH_MANAGER || actor.role === UserRole.DISTRIBUTOR) {
    if (!actor.branchId) throw forbidden();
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
  requireRole(actor, UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.DISTRIBUTOR);
  return list(query, getScope(actor));
};

export const findByProject = async (
  projectIdValue: string,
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
  const projectId = parseId(projectIdValue);
  const project = await distributionRepository.findProject(projectId);
  if (!project) throw new Error("Project not found");
  if (
    actor.role === UserRole.PROJECT_MANAGER
    && project.projectManagerId !== parseId(actor.sub)
  ) {
    throw forbidden();
  }
  return list(query, { ...getScope(actor), projectId });
};

export const findByDistributor = async (
  distributorIdValue: string,
  query: ListDistributionsQuery,
  actor: AuthUser,
) => {
  requireRole(actor, UserRole.ADMIN, UserRole.BRANCH_MANAGER, UserRole.DISTRIBUTOR);
  const distributorId = parseId(distributorIdValue);
  if (actor.role === UserRole.DISTRIBUTOR && distributorId !== parseId(actor.sub)) {
    throw forbidden();
  }
  return list(query, { ...getScope(actor), distributedById: distributorId });
};

