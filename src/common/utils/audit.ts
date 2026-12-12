import type { Prisma } from "../../generated/prisma/client.js";
import type { AuditAction, AuditEntityType, PrincipalType } from "../../generated/prisma/enums.js";
import { prisma } from "../../lib/prisma.js";

const jsonReplacer = (_key: string, value: any) => {
  // 1. Handle BigInt (Prisma IDs)
  if (typeof value === "bigint") {
    return value.toString();
  }
  // 2. Handle Date (Explicitly convert to ISO string)
  if (value instanceof Date) {
    return value.toISOString();
  }
  return value;
};

export type AuditData = {
  userId: bigint | null;
  principalType: PrincipalType | null;
  action: AuditAction;
  entityType: AuditEntityType;
  entityId: bigint | null;
  branchId?: bigint | null;
  projectId?: bigint | null;
  oldValues?: any;
  newValues?: any;
};

export const recordAudit = async (
  data: AuditData,
  tx: Prisma.TransactionClient | typeof prisma = prisma,
) => {
  const sanitize = (value: any) => {
    if (!value || typeof value !== "object") return value;
    if (Array.isArray(value)) return value;
    const sanitized = { ...value };
    delete sanitized.password;
    delete sanitized.passwordHash;
    delete sanitized.refreshToken;
    return sanitized;
  };
  const safeOldValues = data.oldValues
    ? sanitize(JSON.parse(JSON.stringify(data.oldValues, jsonReplacer)))
    : undefined;
  const safeNewValues = data.newValues
    ? sanitize(JSON.parse(JSON.stringify(data.newValues, jsonReplacer)))
    : undefined;

  await tx.auditLog.create({
      data: {
        userId: data.userId,
        principalType: data.principalType,
        action: data.action,
        entityType: data.entityType,
        entityId: data.entityId,
        ...(data.branchId !== undefined && { branchId: data.branchId }),
        ...(data.projectId !== undefined && { projectId: data.projectId }),
        ...(safeOldValues && { oldValues: safeOldValues }),
        ...(safeNewValues && { newValues: safeNewValues }),
      },
  });
};