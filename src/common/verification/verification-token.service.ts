import {
  VerificationPrincipalType,
  VerificationTokenPurpose,
} from "../../generated/prisma/enums.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { prisma } from "../../lib/prisma.js";
import { generateVerificationToken, hashVerificationToken } from "../utils/verification-token.js";
import * as verificationTokenRepository from "./verification-token.repository.js";

type DbClient = Prisma.TransactionClient | typeof prisma;

const expirationMinutes = (purpose: VerificationTokenPurpose) =>
  purpose === VerificationTokenPurpose.PASSWORD_RESET ? 15 : 24 * 60;

export const issueVerificationToken = async (
  principalType: VerificationPrincipalType,
  purpose: VerificationTokenPurpose,
  email: string,
  principalId: bigint,
  tx: DbClient = prisma,
) => {
  const rawToken = generateVerificationToken();
  const expiresAt = new Date(
    Date.now() + expirationMinutes(purpose) * 60 * 1000,
  );

  await verificationTokenRepository.issue({
    principalType,
    purpose,
    email,
    tokenHash: hashVerificationToken(rawToken),
    expiresAt,
    ...(principalType === VerificationPrincipalType.USER
      ? { userId: principalId }
      : { donorId: principalId }),
  }, tx);

  return rawToken;
};
