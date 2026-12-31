import type { Prisma } from "../../generated/prisma/client.js";
import {
  VerificationPrincipalType,
  VerificationTokenPurpose,
} from "../../generated/prisma/enums.js";
import { prisma } from "../../lib/prisma.js";
import type { DbClient } from "../types/db-client.type.js";

export type IssueVerificationTokenInput = {
  principalType: VerificationPrincipalType;
  purpose: VerificationTokenPurpose;
  email: string;
  userId?: bigint;
  donorId?: bigint;
  tokenHash: string;
  expiresAt: Date;
};

export const issue = async (
  input: IssueVerificationTokenInput,
  tx: DbClient = prisma,
) => {
  await tx.verificationToken.updateMany({
    where: {
      principalType: input.principalType,
      purpose: input.purpose,
      usedAt: null,
      ...(input.userId !== undefined && { userId: input.userId }),
      ...(input.donorId !== undefined && { donorId: input.donorId }),
    },
    data: { usedAt: new Date() },
  });

  return tx.verificationToken.create({
    data: {
      principalType: input.principalType,
      purpose: input.purpose,
      email: input.email,
      tokenHash: input.tokenHash,
      expiresAt: input.expiresAt,
      ...(input.userId !== undefined && { userId: input.userId }),
      ...(input.donorId !== undefined && { donorId: input.donorId }),
    },
  });
};

export const consume = async (
  tokenHash: string,
  principalType: VerificationPrincipalType,
  purpose: VerificationTokenPurpose,
  tx: Prisma.TransactionClient,
) => {
  const now = new Date();
  const token = await tx.verificationToken.findUnique({
    where: { tokenHash },
  });
  if (
    !token
    || token.principalType !== principalType
    || token.purpose !== purpose
    || token.usedAt !== null
    || token.expiresAt <= now
  ) {
    return null;
  }

  const consumed = await tx.verificationToken.updateMany({
    where: {
      id: token.id,
      tokenHash,
      principalType,
      purpose,
      usedAt: null,
      expiresAt: { gt: now },
    },
    data: { usedAt: now },
  });
  return consumed.count === 1 ? token : null;
};

export const invalidateUnused = async (
  principalType: VerificationPrincipalType,
  purpose: VerificationTokenPurpose,
  principalId: bigint,
  tx: Prisma.TransactionClient,
) =>
  tx.verificationToken.updateMany({
    where: {
      principalType,
      purpose,
      usedAt: null,
      ...(principalType === VerificationPrincipalType.USER
        ? { userId: principalId }
        : { donorId: principalId }),
    },
    data: { usedAt: new Date() },
  });
