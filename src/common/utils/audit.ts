import type { Prisma } from "../../generated/prisma/client.js";
import type { AuditAction, AuditEntityType } from "../../generated/prisma/enums.js";
import { prisma } from "../../lib/prisma.js";

export type AuditData = {
  userId: bigint;
  action: AuditAction;
  entityType: AuditEntityType;
  entityId: bigint;
  oldValues?: Prisma.InputJsonValue;
  newValues?: Prisma.InputJsonValue;
};

export const recordAudit = async (
  data: AuditData,
  tx: Prisma.TransactionClient | typeof prisma = prisma,
) => {
  try {
    await tx.auditLog.create({
      data: {
        userId: data.userId,
        action: data.action,
        entityType: data.entityType,
        entityId: data.entityId,
        ...(data.oldValues && { oldValues: data.oldValues }),
        ...(data.newValues && { newValues: data.newValues }),
      },
    });
  } catch (error) {
    // Swallow the error so audit logging never breaks the main app
    console.error("[AuditLog] Failed to write:", error);
  }
};