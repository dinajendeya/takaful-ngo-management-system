import { Prisma } from "../../generated/prisma/client.js";
import { PrincipalType } from "../../generated/prisma/enums.js";
import { prisma } from "../../lib/prisma.js";

export const findMany = async (
  filters: Prisma.AuditLogWhereInput,
  skip: number,
  take: number,
) => {
  const audits = await prisma.auditLog.findMany({
    where: filters,
    skip,
    take,
    orderBy: { createdAt: "desc" },
  });

  const userIds = [...new Set(audits.flatMap((audit) =>
    audit.principalType === PrincipalType.USER && audit.userId !== null
      ? [audit.userId]
      : [],
  ))];
  const users = userIds.length > 0
    ? await prisma.user.findMany({
      where: { id: { in: userIds } },
      select: { id: true, fullName: true, email: true, role: true },
    })
    : [];
  const usersById = new Map(users.map((user) => [user.id.toString(), user]));

  return audits.map((audit) => ({
    ...audit,
    user: audit.principalType === PrincipalType.USER && audit.userId !== null
      ? usersById.get(audit.userId.toString()) ?? null
      : null,
  }));
};

export const count = (filters: Prisma.AuditLogWhereInput) =>
  prisma.auditLog.count({ where: filters });
