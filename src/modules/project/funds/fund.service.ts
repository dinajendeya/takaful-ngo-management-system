import { parseId } from "../../../common/utils/parseId.js";
import * as fundRepository from "./fund.repository.js";
import type { ListProjectFundsQuery } from "./fund.types.js";
import { getPagination, buildPaginationMeta } from "../../../common/utils/pagination.js";

export const list = async (query: ListProjectFundsQuery) => {
  const filters = {
    ...(query.projectId && { projectId: parseId(query.projectId) }),
    ...(query.currency && { currency: query.currency }),
  };
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const [data, total] = await Promise.all([
    fundRepository.findMany(filters, skip, take),
    fundRepository.count(filters),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

export const getById = async (id: string) => {
  const fund = await fundRepository.findById(parseId(id));
  if (!fund) throw new Error("Project Fund not found");
  return fund;
};