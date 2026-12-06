import { parseId } from "../../../common/utils/parseId.js";
import { DonorAccountStatus, AuditAction, AuditEntityType } from "../../../generated/prisma/enums.js";
import { prisma } from "../../../lib/prisma.js";
import * as donorRepository from "../donors/donor.repository.js";
import * as donorAccountRepository from "./donor-account.repository.js";
import type {
  ListDonorAccountsQuery,
  UpdateDonorAccountDto,
} from "./donor-account.types.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { buildPaginationMeta, getPagination } from "../../../common/utils/pagination.js";

const ensureDonorExists = async (donorId: bigint) => {
  if (!(await donorRepository.findById(donorId))) throw new Error("Donor not found");
};

const listAccounts = async (donorId: bigint, query: ListDonorAccountsQuery) => {
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const filters = { ...(query.status !== undefined && { status: query.status }) };
  const [data, total] = await Promise.all([
    donorAccountRepository.findManyByDonorId(donorId, filters, skip, take),
    donorAccountRepository.countByDonorId(donorId, filters),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

export const listMyAccounts = async (donorId: string, query: ListDonorAccountsQuery) => {
  const id = parseId(donorId);
  await ensureDonorExists(id);
  return listAccounts(id, query);
};

export const getMyAccount = async (donorId: string, accountId: string) => {
  const account = await donorAccountRepository.findById(parseId(accountId));
  return account && account.donorId === parseId(donorId) ? account : null;
};

export const createMyAccount = async (donorId: string, currency: string, requestUser: AuthUser) => {
  const id = parseId(donorId);
  await ensureDonorExists(id);
  return prisma.$transaction(async (tx) => {
    if (await donorAccountRepository.findByCurrency(id, currency, tx)) {
      throw new Error(`An account for ${currency} already exists`);
    }
    const account = await donorAccountRepository.createAccount(id, currency, tx);
    await recordAudit({
      userId: parseId(requestUser.sub),
      principalType: requestUser.principalType,
      action: AuditAction.CREATE,
      entityType: AuditEntityType.DONOR_ACCOUNT,
      entityId: account.id,
      newValues: account,
    }, tx);
    return account;
  });
};

export const updateMyAccount = async (donorId: string, accountId: string, requestUser: AuthUser) => {
  const donorAccount = await getMyAccount(donorId, accountId);
  if (!donorAccount) throw new Error("Donor account not found");
  return prisma.$transaction(async (tx) => {
    const oldAccount = await donorAccountRepository.findById(donorAccount.id, tx);
    if (!oldAccount) throw new Error("Donor account not found");
    const updatedAccount = await donorAccountRepository.update(
      oldAccount.id,
      { status: DonorAccountStatus.CLOSED },
      tx,
    );
    await recordAudit({
      userId: parseId(requestUser.sub),
      principalType: requestUser.principalType,
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.DONOR_ACCOUNT,
      entityId: updatedAccount.id,
      oldValues: oldAccount,
      newValues: updatedAccount,
    }, tx);
    return updatedAccount;
  });
};

export const listAccountsForDonor = async (donorId: string, query: ListDonorAccountsQuery) => {
  const id = parseId(donorId);
  await ensureDonorExists(id);
  return listAccounts(id, query);
};

export const getAccountForDonor = async (donorId: string, accountId: string) => {
  const account = await donorAccountRepository.findById(parseId(accountId));
  return account && account.donorId === parseId(donorId) ? account : null;
};

export const updateDonorAccount = async (
  donorId: string,
  accountId: string,
  data: UpdateDonorAccountDto,
  requestUser: AuthUser,
) => {
  const account = await getAccountForDonor(donorId, accountId);
  if (!account) throw new Error("Donor account not found");
  const status = data.status
    ?? (data.flagged === undefined
      ? undefined
      : data.flagged
        ? DonorAccountStatus.SUSPENDED
        : DonorAccountStatus.ACTIVE);
  return prisma.$transaction(async (tx) => {
    const oldAccount = await donorAccountRepository.findById(account.id, tx);
    if (!oldAccount) throw new Error("Donor account not found");
    const updatedAccount = await donorAccountRepository.update(account.id, {
      ...(status !== undefined && { status }),
      ...(data.flaggedReason !== undefined && { suspendedReason: data.flaggedReason }),
      ...((data.flagged === false || data.status === DonorAccountStatus.ACTIVE)
        && data.flaggedReason === undefined
        && { suspendedReason: null }),
    }, tx);
    await recordAudit({
      userId: parseId(requestUser.sub),
      principalType: requestUser.principalType,
      action: status === DonorAccountStatus.SUSPENDED ? AuditAction.SUSPEND : AuditAction.UPDATE,
      entityType: AuditEntityType.DONOR_ACCOUNT,
      entityId: updatedAccount.id,
      oldValues: oldAccount,
      newValues: updatedAccount,
    }, tx);
    return updatedAccount;
  });
};

export const suspendAccount = async (
  accountId: string,
  requestUser: AuthUser,
  flaggedReason?: string,
) => {
  const id = parseId(accountId);
  if (!(await donorAccountRepository.findById(id))) throw new Error("Donor account not found");
  return prisma.$transaction(async (tx) => {
    const oldAccount = await donorAccountRepository.findById(id, tx);
    if (!oldAccount) throw new Error("Donor account not found");
    const updatedAccount = await donorAccountRepository.update(id, {
      status: DonorAccountStatus.SUSPENDED,
      ...(flaggedReason !== undefined && { suspendedReason: flaggedReason }),
    }, tx);
    await recordAudit({
      userId: parseId(requestUser.sub),
      principalType: requestUser.principalType,
      action: AuditAction.SUSPEND,
      entityType: AuditEntityType.DONOR_ACCOUNT,
      entityId: updatedAccount.id,
      oldValues: oldAccount,
      newValues: updatedAccount,
    }, tx);
    return updatedAccount;
  });
};
