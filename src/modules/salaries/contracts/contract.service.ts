import { parseId } from "../../../common/utils/parseId.js";
import { buildPaginationMeta, getPagination } from "../../../common/utils/pagination.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { AppError } from "../../../common/utils/AppError.js";
import type { CreateContractData, ListContractsQuery } from "./contract.types.js";
import * as contractRepository from "./contract.repository.js";

export const createContract = async (
  userIdValue: string,
  data: CreateContractData,
  requestUser: AuthUser,
) => {
  if (data.baseAmount <= 0) {
    throw new AppError("Salary base amount must be greater than zero", 400);
  }
  if (data.effectiveTo && data.effectiveTo < data.effectiveFrom) {
    throw new AppError("Effective end date must be on or after the start date", 400);
  }

  const userId = parseId(userIdValue);
  const createdById = parseId(requestUser.sub);

  return contractRepository.withTransaction(async (tx) => {
    await contractRepository.lockUser(userId, tx);
    const user = await contractRepository.findUserById(userId, tx);
    if (!user) throw new AppError("User not found", 404);
    if (!user.isActive) throw new AppError("User is inactive", 400);

    const overlap = await contractRepository.findOverlapping(
      userId,
      data.effectiveFrom,
      data.effectiveTo ?? null,
      tx,
    );
    if (overlap) throw new AppError("Salary contract dates overlap an existing contract", 409);

    return contractRepository.create(userId, data, createdById, tx);
  });
};

export const getActiveContract = async (userIdValue: string) => {
  const contract = await contractRepository.findActive(parseId(userIdValue), new Date());
  if (!contract) throw new AppError("Active salary contract not found", 404);
  return contract;
};

export const listContracts = async (query: ListContractsQuery) => {
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const filters = {
    ...(query.userId !== undefined && { userId: parseId(query.userId) }),
  };
  const [data, total] = await Promise.all([
    contractRepository.findMany(filters, skip, take),
    contractRepository.count(filters),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};
