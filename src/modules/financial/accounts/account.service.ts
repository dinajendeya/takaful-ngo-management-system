import { parseId } from "../../../common/utils/parseId.js";
import * as accountRepository from "./account.repository.js";
import type { CreateAccountDto, UpdateAccountDto } from "./account.type.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { prisma } from "../../../lib/prisma.js";
import { AuditAction, AuditEntityType } from "../../../generated/prisma/enums.js";

export const create = async (data: CreateAccountDto, requestUser: AuthUser) => {
  return prisma.$transaction(async (tx) => {
    const account = await accountRepository.create(data, tx);
    await recordAudit({
      userId: parseId(requestUser.sub),
      action: AuditAction.CREATE,
      entityType: AuditEntityType.FINANCIAL_ACCOUNT,
      entityId: account.id,
      newValues: account,
    }, tx);
    return account;
  });
};

export const list = async () => {
  return accountRepository.findMany();
};

export const getById = async (id: string) => {
  const account = await accountRepository.findById(parseId(id));
  if (!account) throw new Error("Financial Account not found");
  return account;
};

export const update = async (id: string, data: UpdateAccountDto, requestUser: AuthUser) => {
  const accountId = parseId(id);
  return prisma.$transaction(async (tx) => {
    const oldAccount = await accountRepository.findById(accountId, tx);
    if (!oldAccount) throw new Error("Financial Account not found");
    const updatedAccount = await accountRepository.update(accountId, data, tx);
    await recordAudit({
      userId: parseId(requestUser.sub),
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.FINANCIAL_ACCOUNT,
      entityId: accountId,
      oldValues: oldAccount,
      newValues: updatedAccount,
    }, tx);
    return updatedAccount;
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
      action: AuditAction.DEACTIVATE,
      entityType: AuditEntityType.FINANCIAL_ACCOUNT,
      entityId: accountId,
      oldValues: oldAccount,
      newValues: updatedAccount,
    }, tx);
    return updatedAccount;
  });
};