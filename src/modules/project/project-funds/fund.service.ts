import { parseId } from "../../../common/utils/parseId.js";
import { buildPaginationMeta, getPagination } from "../../../common/utils/pagination.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { UserRole } from "../../../generated/prisma/enums.js";
import * as fundRepository from "./fund.repository.js";
import type { ListProjectFundsQuery } from "./fund.types.js";
import { AppError } from "../../../common/utils/AppError.js";

const withCalculatedAmounts = async <T extends { id: bigint }>(fund: T) => {
  const [allocatedBalance, totalReceived, totalSpent] = await Promise.all([
    fundRepository.calculateBalance(fund.id),
    fundRepository.calculateTotalReceived(fund.id),
    fundRepository.calculateTotalSpent(fund.id),
  ]);
  return { ...fund, allocatedBalance, totalReceived, totalSpent };
};

const assertProjectManagerAccess = (projectManagerId: bigint | null, actor: AuthUser) => {
  if (actor.role === UserRole.PROJECT_MANAGER && projectManagerId !== parseId(actor.sub)) {
    throw new AppError("Forbidden", 403);
  }
};

export const list = async (query: ListProjectFundsQuery, actor: AuthUser) => {
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const filters = {
    ...(query.projectId && { projectId: parseId(query.projectId) }),
    ...(query.financialAccountId && { financialAccountId: parseId(query.financialAccountId) }),
    ...(actor.role === UserRole.PROJECT_MANAGER && { projectManagerId: parseId(actor.sub) }),
  };
  const [funds, total] = await Promise.all([
    fundRepository.findMany(filters, skip, take),
    fundRepository.count(filters),
  ]);
  return {
    data: await Promise.all(funds.map(withCalculatedAmounts)),
    meta: buildPaginationMeta(total, page, limit),
  };
};

export const getById = async (id: string, actor: AuthUser) => {
  const fund = await fundRepository.findById(parseId(id));
  if (!fund) throw new AppError("Project fund not found", 404);
  assertProjectManagerAccess(fund.project.projectManagerId, actor);
  return withCalculatedAmounts(fund);
};
