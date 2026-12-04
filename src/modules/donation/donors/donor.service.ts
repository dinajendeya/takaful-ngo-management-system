import { hashPassword } from "../../../common/utils/password.js";
import { parseId } from "../../../common/utils/parseId.js";
import { DonorAccountStatus } from "../../../generated/prisma/enums.js";
import { prisma } from "../../../lib/prisma.js";
import * as donorRepository from "./donor.repository.js";
import type {
  AdminCreateDonorDto,
  AdminUpdateDonorDto,
  ListDonorAccountsQuery,
  ListDonorsQuery,
  UpdateDonorAccountDto,
} from "./donor.types.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { AuditAction, AuditEntityType } from "../../../generated/prisma/enums.js";
import { buildPaginationMeta, getPagination } from "../../../common/utils/pagination.js";

export const getMyProfile = async (id: string) => {
  const donor = await donorRepository.findById(parseId(id));
  if (!donor) throw new Error("Donor not found");
  return donor;
};

export const updateMyProfile = async (
  id: string,
  data: { name?: string; contactPerson?: string; phone?: string },
  requestUser: AuthUser,
) => {
  const donorId = parseId(id);
  return prisma.$transaction(async (tx) => {
    const oldDonor = await donorRepository.findById(donorId, tx);
    if (!oldDonor) throw new Error("Donor not found");
    const updatedDonor = await donorRepository.update(donorId, data, tx);
    await recordAudit({
      userId: parseId(requestUser.sub),
      principalType: requestUser.principalType,
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.DONOR,
      entityId: updatedDonor.id,
      oldValues: oldDonor,
      newValues: updatedDonor,
    }, tx);
    return updatedDonor;
  });
};

export const listAllDonors = async (query: ListDonorsQuery) => {
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const filters = { ...(query.search !== undefined && { search: query.search }) };
  const [data, total] = await Promise.all([
    donorRepository.findMany(filters, skip, take),
    donorRepository.count(filters),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

export const getDonorById = async (id: string) => {
  const donor = await donorRepository.findById(parseId(id));
  if (!donor) throw new Error("Donor not found");
  return donor;
};

export const adminCreateDonor = async (data: AdminCreateDonorDto, requestUser: AuthUser) => {
  const { currency, password, ...donorData } = data;
  const passwordHash = await hashPassword(password);
  return prisma.$transaction(async (tx) => {
    if (await donorRepository.findByEmail(data.email, tx)) throw new Error("Email already registered");
    const donor = await donorRepository.create({ ...donorData, passwordHash }, tx);
    if (currency) await donorRepository.createAccount(donor.id, currency, tx);
    const createdDonor = await donorRepository.findById(donor.id, tx);
    if (!createdDonor) throw new Error("Donor not found");
    await recordAudit({
      userId: parseId(requestUser.sub),
      principalType: requestUser.principalType,
      action: AuditAction.CREATE,
      entityType: AuditEntityType.DONOR,
      entityId: createdDonor.id,
      newValues: createdDonor,
    }, tx);
    return createdDonor;
  });
};

export const adminUpdateDonor = async (id: string, data: AdminUpdateDonorDto, requestUser: AuthUser) => {
  const donorId = parseId(id);
  return prisma.$transaction(async (tx) => {
    const oldDonor = await donorRepository.findById(donorId, tx);
    if (!oldDonor) throw new Error("Donor not found");
    const updatedDonor = await donorRepository.update(donorId, data, tx);
    await recordAudit({
      userId: parseId(requestUser.sub),
      principalType: requestUser.principalType,
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.DONOR,
      entityId: updatedDonor.id,
      oldValues: oldDonor,
      newValues: updatedDonor,
    }, tx);
    return updatedDonor;
  });
};

export const listMyAccounts = async (donorId: string, query: ListDonorAccountsQuery) => {
  const id = parseId(donorId);
  if (!(await donorRepository.findById(id))) throw new Error("Donor not found");
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const filters = { ...(query.status !== undefined && { status: query.status }) };
  const [data, total] = await Promise.all([
    donorRepository.findAccountsByDonorId(id, filters, skip, take),
    donorRepository.countAccountsByDonorId(id, filters),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

export const createMyAccount = async (donorId: string, currency: string, requestUser: AuthUser) => {
  const id = parseId(donorId);
  if (!(await donorRepository.findById(id))) throw new Error("Donor not found");
  return prisma.$transaction(async (tx) => {
    if (await donorRepository.findAccountByCurrency(id, currency, tx)) {
      throw new Error(`An account for ${currency} already exists`);
    }
    const account = await donorRepository.createAccount(id, currency, tx);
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
  const donorAccount = await donorRepository.findAccountById(parseId(accountId));
  if (!donorAccount || donorAccount.donorId !== parseId(donorId)) throw new Error("Donor account not found");
  return prisma.$transaction(async (tx) => {
    const oldAccount = await donorRepository.findAccountById(donorAccount.id, tx);
    if (!oldAccount) throw new Error("Donor account not found");
    const updatedAccount = await donorRepository.updateAccount(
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
  if (!(await donorRepository.findById(id))) throw new Error("Donor not found");
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const filters = { ...(query.status !== undefined && { status: query.status }) };
  const [data, total] = await Promise.all([
    donorRepository.findAccountsByDonorId(id, filters, skip, take),
    donorRepository.countAccountsByDonorId(id, filters),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

export const updateDonorAccount = async (
  donorId: string,
  accountId: string,
  data: UpdateDonorAccountDto,
  requestUser: AuthUser,
) => {
  const account = await donorRepository.findAccountById(parseId(accountId));
  if (!account || account.donorId !== parseId(donorId)) throw new Error("Donor account not found");

  const status = data.status
    ?? (data.flagged === undefined
      ? undefined
      : data.flagged
        ? DonorAccountStatus.SUSPENDED
        : DonorAccountStatus.ACTIVE);
  return prisma.$transaction(async (tx) => {
    const oldAccount = await donorRepository.findAccountById(account.id, tx);
    if (!oldAccount) throw new Error("Donor account not found");
    const updatedAccount = await donorRepository.updateAccount(account.id, {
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

export const suspendAccount = async (accountId: string, requestUser: AuthUser, flaggedReason?: string) => {
  const id = parseId(accountId);
  if (!(await donorRepository.findAccountById(id))) throw new Error("Donor account not found");
  return prisma.$transaction(async (tx) => {
    const oldAccount = await donorRepository.findAccountById(id, tx);
    if (!oldAccount) throw new Error("Donor account not found");
    const updatedAccount = await donorRepository.updateAccount(id, {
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
