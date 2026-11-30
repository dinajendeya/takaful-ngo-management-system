import { hashPassword } from "../../../common/utils/password.js";
import { parseId } from "../../../common/utils/parseId.js";
import { DonorAccountStatus } from "../../../generated/prisma/enums.js";
import { prisma } from "../../../lib/prisma.js";
import * as donorRepository from "./donor.repository.js";
import type {
  AdminCreateDonorDto,
  AdminUpdateDonorDto,
  UpdateDonorAccountDto,
} from "./donor.types.js";

const isUniqueConstraintError = (error: unknown): boolean =>
  typeof error === "object"
  && error !== null
  && "code" in error
  && error.code === "P2002";

const createAccount = async (donorId: bigint, currency: string) => {
  if (await donorRepository.findAccountByCurrency(donorId, currency)) {
    throw new Error(`An account for ${currency} already exists`);
  }
  try {
    return await donorRepository.createAccount(donorId, currency);
  } catch (error) {
    if (isUniqueConstraintError(error)) throw new Error(`An account for ${currency} already exists`);
    throw error;
  }
};

export const getMyProfile = async (id: string) => {
  const donor = await donorRepository.findById(parseId(id));
  if (!donor) throw new Error("Donor not found");
  return donor;
};

export const updateMyProfile = async (
  id: string,
  data: { name?: string; contactPerson?: string; phone?: string },
) => donorRepository.update(parseId(id), data);

export const listAllDonors = async (page: number, limit: number) => {
  const skip = (page - 1) * limit;
  const [donors, total] = await Promise.all([
    donorRepository.findMany(skip, limit),
    prisma.donor.count(),
  ]);
  return { data: donors, meta: { page, limit, total } };
};

export const getDonorById = async (id: string) => {
  const donor = await donorRepository.findById(parseId(id));
  if (!donor) throw new Error("Donor not found");
  return donor;
};

export const adminCreateDonor = async (data: AdminCreateDonorDto) => {
  const { currency, password, ...donorData } = data;
  const passwordHash = await hashPassword(password);
  return prisma.$transaction(async (tx) => {
    if (await donorRepository.findByEmail(data.email, tx)) throw new Error("Email already registered");
    const donor = await donorRepository.create({ ...donorData, passwordHash }, tx);
    if (currency) await donorRepository.createAccount(donor.id, currency, tx);
    return donorRepository.findById(donor.id, tx);
  });
};

export const adminUpdateDonor = async (id: string, data: AdminUpdateDonorDto) =>
  donorRepository.update(parseId(id), data);

export const listMyAccounts = async (donorId: string) => {
  const id = parseId(donorId);
  if (!(await donorRepository.findById(id))) throw new Error("Donor not found");
  return donorRepository.findAccountsByDonorId(id);
};

export const createMyAccount = async (donorId: string, currency: string) => {
  const id = parseId(donorId);
  if (!(await donorRepository.findById(id))) throw new Error("Donor not found");
  return createAccount(id, currency);
};

export const updateMyAccount = async (donorId: string, accountId: string) => {
  const donorAccount = await donorRepository.findAccountById(parseId(accountId));
  if (!donorAccount || donorAccount.donorId !== parseId(donorId)) throw new Error("Donor account not found");
  return donorRepository.updateAccount(donorAccount.id, { status: DonorAccountStatus.CLOSED });
};

export const listAccountsForDonor = async (donorId: string) => {
  const id = parseId(donorId);
  if (!(await donorRepository.findById(id))) throw new Error("Donor not found");
  return donorRepository.findAccountsByDonorId(id);
};

export const updateDonorAccount = async (donorId: string, accountId: string, data: UpdateDonorAccountDto) => {
  const account = await donorRepository.findAccountById(parseId(accountId));
  if (!account || account.donorId !== parseId(donorId)) throw new Error("Donor account not found");

  const status = data.status
    ?? (data.flagged === undefined
      ? undefined
      : data.flagged
        ? DonorAccountStatus.SUSPENDED
        : DonorAccountStatus.ACTIVE);
  return donorRepository.updateAccount(account.id, {
    ...(status !== undefined && { status }),
    ...(data.flaggedReason !== undefined && { suspendedReason: data.flaggedReason }),
    ...((data.flagged === false || data.status === DonorAccountStatus.ACTIVE)
      && data.flaggedReason === undefined
      && { suspendedReason: null }),
  });
};

export const suspendAccount = async (accountId: string, flaggedReason?: string) => {
  const id = parseId(accountId);
  if (!(await donorRepository.findAccountById(id))) throw new Error("Donor account not found");
  return donorRepository.updateAccount(id, {
    status: DonorAccountStatus.SUSPENDED,
    ...(flaggedReason !== undefined && { suspendedReason: flaggedReason }),
  });
};
