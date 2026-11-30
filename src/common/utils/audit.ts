import type { Prisma } from "../../generated/prisma/client.js";
import type { AuditAction, AuditEntityType } from "../../generated/prisma/enums.js";
import { prisma } from "../../lib/prisma.js";

export type AuditData = {
  userId?: bigint | null;
  action: AuditAction;
  entityType: AuditEntityType;
  entityId: bigint | null;
  oldValues?: Prisma.InputJsonValue;
  newValues?: Prisma.InputJsonValue;
};

export const recordAudit = async (
  data: AuditData,
  tx: Prisma.TransactionClient | typeof prisma = prisma,
) =>
  tx.auditLog.create({
    data: {
      userId: data.userId ?? null,
      action: data.action,
      entityType: data.entityType,
      entityId: data.entityId,
      ...(data.oldValues !== undefined && { oldValues: data.oldValues }),
      ...(data.newValues !== undefined && { newValues: data.newValues }),
    },
  });