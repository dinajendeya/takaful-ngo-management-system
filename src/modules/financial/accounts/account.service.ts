import { parseId } from "../../../common/utils/parseId.js";
import * as accountRepository from "./account.repository.js";
import * as transactionRepository from "../transactions/transaction.repository.js";
import type { CreateAccountDto, ListAccountsQuery, UpdateAccountDto } from "./account.type.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { prisma } from "../../../lib/prisma.js";
import { Prisma } from "../../../generated/prisma/client.js";
import { AuditAction, AuditEntityType, UserRole } from "../../../generated/prisma/enums.js";
import { buildPaginationMeta, getPagination } from "../../../common/utils/pagination.js";

export class AccountConflictError extends Error {
  constructor() {
    super("A financial account with this name and currency already exists");
    this.name = "AccountConflictError";
  }
}

const isUniqueConstraintViolation = (
  error: unknown,
): error is Prisma.PrismaClientKnownRequestError =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";

const ensureAccountNameCurrencyAvailable = async (
  name: string,
  currency: string,
  tx: Prisma.TransactionClient,
  excludedAccountId?: bigint,
) => {
  const existing = await accountRepository.findByNameAndCurrency(name, currency, tx);
  if (existing && existing.id !== excludedAccountId) throw new AccountConflictError();
};

const assertAccountManagementPermission = (requestUser: AuthUser) => {
  if (requestUser.role !== UserRole.ADMIN && requestUser.role !== UserRole.FINANCE_MANAGER) {
    throw new Error("Forbidden");
  }
};

const withCalculatedAmounts = async <T extends { id: bigint }>(account: T) => {
  const [balance, totalReceived, totalSpent] = await Promise.all([
    accountRepository.calculateBalance(account.id),
    accountRepository.calculateTotalReceived(account.id),
    accountRepository.calculateTotalSpent(account.id),
  ]);
  return { ...account, balance, totalReceived, totalSpent };
};

export const create = async (data: CreateAccountDto, requestUser: AuthUser) => {
  assertAccountManagementPermission(requestUser);
  try {
    return await prisma.$transaction(async (tx) => {
      await ensureAccountNameCurrencyAvailable(data.name, data.currency, tx);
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
  } catch (error) {
    if (isUniqueConstraintViolation(error)) throw new AccountConflictError();
    throw error;
  }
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
  assertAccountManagementPermission(requestUser);
  const accountId = parseId(id);
  try {
    return await prisma.$transaction(async (tx) => {
      const oldAccount = await accountRepository.findById(accountId, tx);
      if (!oldAccount) throw new Error("Financial Account not found");
      if (data.currency !== undefined && data.currency !== oldAccount.currency) {
        const hasTransactions = await transactionRepository.hasAccountTransactions(accountId, tx);
        const hasProjectFunds = await accountRepository.hasProjectFunds(accountId, tx);
        if (hasTransactions || hasProjectFunds) {
          throw new Error("An account's currency cannot be changed after it has project funds or financial transactions");
        }
      }
      await ensureAccountNameCurrencyAvailable(
        data.name ?? oldAccount.name,
        data.currency ?? oldAccount.currency,
        tx,
        accountId,
      );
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
  } catch (error) {
    if (isUniqueConstraintViolation(error)) throw new AccountConflictError();
    throw error;
  }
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