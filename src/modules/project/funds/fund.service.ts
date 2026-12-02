import { parseId } from "../../../common/utils/parseId.js";
import * as fundRepository from "./fund.repository.js";
import type { ListProjectFundsQuery } from "./fund.types.js";

export const list = async (query: ListProjectFundsQuery) => {
  const filters = {
    ...(query.projectId && { projectId: parseId(query.projectId) }),
    ...(query.currency && { currency: query.currency }),
  };
  const { data, total } = await fundRepository.findMany(filters, query.page, query.limit);
  return { data, meta: { page: query.page, limit: query.limit, total } };
};

export const getById = async (id: string) => {
  const fund = await fundRepository.findById(parseId(id));
  if (!fund) throw new Error("Project Fund not found");
  return fund;
};