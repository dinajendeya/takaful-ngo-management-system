import { hashPassword } from "../../../common/utils/password.js";
import { parseId } from "../../../common/utils/parseId.js";
import { AppError } from "../../../common/utils/AppError.js";
import { prisma } from "../../../lib/prisma.js";
import * as donorRepository from "./donor.repository.js";
import * as donorAccountRepository from "../donor-accounts/donor-account.repository.js";
import type {
  AdminCreateDonorDto,
  AdminUpdateDonorDto,
  ListDonorsQuery,
} from "./donor.types.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { AuditAction, AuditEntityType } from "../../../generated/prisma/enums.js";
import { buildPaginationMeta, getPagination } from "../../../common/utils/pagination.js";
import {
  VerificationPrincipalType,
  VerificationTokenPurpose,
} from "../../../generated/prisma/enums.js";
import { issueVerificationToken } from "../../../common/verification/verification-token.service.js";
import { emailService } from "../../../common/email/email.service.js";

export const getMyProfile = async (id: string) => {
  const donor = await donorRepository.findById(parseId(id));
  if (!donor) throw new AppError("Donor not found", 404);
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
    if (!oldDonor) throw new AppError("Donor not found", 404);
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
  if (!donor) throw new AppError("Donor not found", 404);
  return donor;
};

export const adminCreateDonor = async (data: AdminCreateDonorDto, requestUser: AuthUser) => {
  const normalizedEmail = data.email.trim().toLowerCase();
  const { currency, password, ...donorData } = data;
  const passwordHash = await hashPassword(password);
  let rawVerificationToken: string | null = null;
  const createdDonor = await prisma.$transaction(async (tx) => {
    if (await donorRepository.findByEmail(normalizedEmail, tx)) throw new AppError("Email already registered", 409);
    const donor = await donorRepository.create({ ...donorData, email: normalizedEmail, passwordHash }, tx);
    const account = currency
      ? await donorAccountRepository.createAccount(donor.id, currency, tx)
      : undefined;
    const createdDonor = await donorRepository.findById(donor.id, tx);
    if (!createdDonor) throw new AppError("Donor could not be retrieved after creation", 500);
    if (account) {
      await recordAudit({
        userId: parseId(requestUser.sub),
        principalType: requestUser.principalType,
        action: AuditAction.CREATE,
        entityType: AuditEntityType.DONOR_ACCOUNT,
        entityId: account.id,
        newValues: account,
      }, tx);
    }
    await recordAudit({
      userId: parseId(requestUser.sub),
      principalType: requestUser.principalType,
      action: AuditAction.CREATE,
      entityType: AuditEntityType.DONOR,
      entityId: createdDonor.id,
      newValues: createdDonor,
    }, tx);
    rawVerificationToken = await issueVerificationToken(
      VerificationPrincipalType.DONOR,
      VerificationTokenPurpose.EMAIL_VERIFICATION,
      createdDonor.email,
      createdDonor.id,
      tx,
    );
    return createdDonor;
  });
  if (rawVerificationToken) {
    await emailService.sendEmailVerificationEmail(createdDonor.email, rawVerificationToken);
  }
  return createdDonor;
};

export const adminUpdateDonor = async (id: string, data: AdminUpdateDonorDto, requestUser: AuthUser) => {
  const donorId = parseId(id);
  return prisma.$transaction(async (tx) => {
    const oldDonor = await donorRepository.findById(donorId, tx);
    if (!oldDonor) throw new AppError("Donor not found", 404);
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
