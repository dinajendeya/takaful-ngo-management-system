import type { Prisma } from "../../generated/prisma/client.js";
import { AuditEntityType, UserRole } from "../../generated/prisma/enums.js";
import type { AuthUser } from "../../common/types/auth-user.js";
import { AppError } from "../../common/utils/AppError.js";
import { buildPaginationMeta, getPagination } from "../../common/utils/pagination.js";
import { parseId } from "../../common/utils/parseId.js";
import * as projectRepository from "../project/projects/project.repository.js";
import * as auditRepository from "./audit.repository.js";
import type { ListAuditsQuery } from "./audit.types.js";

const financialEntityTypes = [
  AuditEntityType.FINANCIAL_TRANSACTION,
  AuditEntityType.FINANCIAL_ACCOUNT,
  AuditEntityType.EXPENSE,
  AuditEntityType.PROJECT_EXPENSE,
  AuditEntityType.EXPENSE_CATEGORY,
  AuditEntityType.SALARY,
  AuditEntityType.MONETARY_DONATION,
  AuditEntityType.MONETARY_DISTRIBUTION,
];

const inventoryEntityTypes = [
  AuditEntityType.INVENTORY,
  AuditEntityType.INVENTORY_TRANSACTION,
  AuditEntityType.ITEM,
  AuditEntityType.PARCEL,
  AuditEntityType.ITEM_DONATION,
  AuditEntityType.PARCEL_DONATION,
  AuditEntityType.PARCEL_DISTRIBUTION,
];

export const list = async (query: ListAuditsQuery, requestUser: AuthUser) => {
  const conditions: Prisma.AuditLogWhereInput[] = [];

  switch (requestUser.role) {
    case UserRole.ADMIN:
      break;
    case UserRole.FINANCE_MANAGER:
      conditions.push({ entityType: { in: financialEntityTypes } });
      break;
    case UserRole.INVENTORY_MANAGER:
      conditions.push({ entityType: { in: inventoryEntityTypes } });
      break;
    case UserRole.BRANCH_MANAGER:
      if (!requestUser.branchId) {
        throw new AppError("You are not authorized to view audit logs", 403);
      }
      conditions.push({ branchId: parseId(requestUser.branchId) });
      break;
    case UserRole.PROJECT_MANAGER: {
      const projectIds = await projectRepository.findIdsByManagerId(parseId(requestUser.sub));
      conditions.push({ projectId: { in: projectIds } });
      break;
    }
    default:
      throw new AppError("You are not authorized to view audit logs", 403);
  }

  if (query.action) conditions.push({ action: query.action });
  if (query.entityType) conditions.push({ entityType: query.entityType });
  if (query.userId) conditions.push({ userId: parseId(query.userId) });
  if (query.branchId) conditions.push({ branchId: parseId(query.branchId) });
  if (query.projectId) conditions.push({ projectId: parseId(query.projectId) });
  if (query.startDate || query.endDate) {
    conditions.push({
      createdAt: {
        ...(query.startDate && { gte: query.startDate }),
        ...(query.endDate && { lte: query.endDate }),
      },
    });
  }

  const filters: Prisma.AuditLogWhereInput = conditions.length > 0
    ? { AND: conditions }
    : {};
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const [data, total] = await Promise.all([
    auditRepository.findMany(filters, skip, take),
    auditRepository.count(filters),
  ]);

  return { data, meta: buildPaginationMeta(total, page, limit) };
};
