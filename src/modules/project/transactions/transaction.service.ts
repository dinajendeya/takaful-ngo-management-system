import { parseId } from "../../../common/utils/parseId.js";
import * as transactionRepository from "./transaction.repository.js";
import type { ListProjectTransactionsQuery } from "./transaction.types.js";
import { getPagination, buildPaginationMeta } from "../../../common/utils/pagination.js";

export const list = async (query: ListProjectTransactionsQuery) => {
  const filters = {
    ...(query.projectId && { projectId: parseId(query.projectId) }),
    ...(query.currency && { currency: query.currency }),
  };
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const [data, total] = await Promise.all([
    transactionRepository.findMany(filters, skip, take),
    transactionRepository.count(filters),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

export const getById = async (id: string) => {
  const projectTransaction = await transactionRepository.findById(parseId(id));
  if (!projectTransaction) throw new Error("Project transaction not found");
  return projectTransaction;
};