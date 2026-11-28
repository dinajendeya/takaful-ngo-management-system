import { parseId } from "../../../common/utils/parseId.js";
import * as accountRepository from "./account.repository.js";
import type { CreateAccountDto, UpdateAccountDto } from "./account.type.js";

export const create = async (data: CreateAccountDto) => {
  return accountRepository.create(data);
};

export const list = async () => {
  return accountRepository.findMany();
};

export const getById = async (id: string) => {
  const account = await accountRepository.findById(parseId(id));
  if (!account) throw new Error("Financial Account not found");
  return account;
};

export const update = async (id: string, data: UpdateAccountDto) => {
  const accountId = parseId(id);
  if (!(await accountRepository.findById(accountId))) {
    throw new Error("Financial Account not found");
  }
  return accountRepository.update(accountId, data);
};

export const deactivate = async (id: string) => {
  const accountId = parseId(id);
  if (!(await accountRepository.findById(accountId))) {
    throw new Error("Financial Account not found");
  }
  await accountRepository.deactivate(accountId);
};