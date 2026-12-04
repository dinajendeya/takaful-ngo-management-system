import { parseId } from "../../../common/utils/parseId.js";
import * as accountRepository from "./account.repository.js";
import * as transactionRepository from "../transactions/transaction.repository.js";
import type { CreateAccountDto, ListAccountsQuery, UpdateAccountDto } from "./account.type.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { prisma } from "../../../lib/prisma.js";
import { AuditAction, AuditEntityType } from "../../../generated/prisma/enums.js";
import { buildPaginationMeta, getPagination } from "../../../common/utils/pagination.js";

const withCalculatedAmounts = async <T extends { id: bigint }>(account: T) => {
  const [balance, totalReceived, totalSpent] = await Promise.all([
    accountRepository.calculateBalance(account.id),
    accountRepository.calculateTotalReceived(account.id),
    accountRepository.calculateTotalSpent(account.id),
  ]);
  return { ...account, balance, totalReceived, totalSpent };
};

export const create = async (data: CreateAccountDto, requestUser: AuthUser) => {
  return prisma.$transaction(async (tx) => {
    const account = await accountRepository.create(data, tx);
    await recordAudit({
      userId: parseId(requestUser.sub),
      principalType: requestUser.principalType,
      action: AuditAction.CREATE,
      entityType: AuditEntityType.FINANCIAL_ACCOUNT,
      entityId: account.id,
      newValues: account,
    }, tx);
    return withCalculatedAmounts(account);
  });
};

export const list = async (query: ListAccountsQuery) => {
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const filters = { ...(query.search !== undefined && { search: query.search }) };
  const [accounts, total] = await Promise.all([
    accountRepository.findMany(filters, skip, take),
    accountRepository.count(filters),
  ]);
  return {
    data: await Promise.all(accounts.map(withCalculatedAmounts)),
    meta: buildPaginationMeta(total, page, limit),
  };
};

export const getById = async (id: string) => {
  const account = await accountRepository.findById(parseId(id));
  if (!account) throw new Error("Financial Account not found");
  return withCalculatedAmounts(account);
};

export const update = async (id: string, data: UpdateAccountDto, requestUser: AuthUser) => {
  const accountId = parseId(id);
  return prisma.$transaction(async (tx) => {
    const oldAccount = await accountRepository.findById(accountId, tx);
    if (!oldAccount) throw new Error("Financial Account not found");
    if (data.currency !== undefined && data.currency !== oldAccount.currency) {
      const hasTransactions = await transactionRepository.hasAccountTransactions(accountId, tx);
      const hasProjectFunds = await accountRepository.hasProjectFunds(accountId, tx);
      if (hasTransactions || hasProjectFunds) {
        throw new Error("An account's currency cannot be changed after it has project funds or financial transactions");
      }
    }
    const updatedAccount = await accountRepository.update(accountId, data, tx);
    await recordAudit({
      userId: parseId(requestUser.sub),
      principalType: requestUser.principalType,
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.FINANCIAL_ACCOUNT,
      entityId: accountId,
      oldValues: oldAccount,
      newValues: updatedAccount,
    }, tx);
    return withCalculatedAmounts(updatedAccount);
  });
};

export const deactivate = async (id: string, requestUser: AuthUser) => {
  const accountId = parseId(id);
  return prisma.$transaction(async (tx) => {
    const oldAccount = await accountRepository.findById(accountId, tx);
    if (!oldAccount) throw new Error("Financial Account not found");
    const updatedAccount = await accountRepository.deactivate(accountId, tx);
    await recordAudit({
      userId: parseId(requestUser.sub),
      principalType: requestUser.principalType,
      action: AuditAction.DEACTIVATE,
      entityType: AuditEntityType.FINANCIAL_ACCOUNT,
      entityId: accountId,
      oldValues: oldAccount,
      newValues: updatedAccount,
    }, tx);
    return withCalculatedAmounts(updatedAccount);
  });
};