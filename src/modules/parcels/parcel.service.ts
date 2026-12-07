import { parseId } from "../../common/utils/parseId.js";
import type { AuthUser } from "../../common/types/auth-user.js";
import { recordAudit } from "../../common/utils/audit.js";
import { AuditAction, AuditEntityType } from "../../generated/prisma/enums.js";
import { prisma } from "../../lib/prisma.js";
import { buildPaginationMeta, getPagination } from "../../common/utils/pagination.js";
import * as templateRepository from "./parcel.repository.js";
import * as itemRepository from "../branches/catalog/items/item.repository.js";
import type { CreateTemplateDto, UpdateTemplateDto, CreateTemplateData, UpdateTemplateData, ListParcelTemplatesQuery } from "./parcel.types.js";

const validateItems = async (items: { itemId: string; quantity: number }[]) => {
  for (const item of items) {
    const itemId = parseId(item.itemId);
    if (!(await itemRepository.findById(itemId))) {
      throw new Error(`Item with ID ${item.itemId} not found`);
    }
  }
};

export const create = async (data: CreateTemplateDto, requestUser: AuthUser) => {
  if (await templateRepository.findByName(data.name)) {
    throw new Error("A parcel template with this name already exists");
  }

  await validateItems(data.items);

  const createData: CreateTemplateData = {
    name: data.name,
    ...(data.description !== undefined && { description: data.description }),
    createdById: parseId(requestUser.sub),
    items: data.items.map((i) => ({
      itemId: parseId(i.itemId),
      quantity: i.quantity,
    })),
  };

  const userId = parseId(requestUser.sub);
  return prisma.$transaction(async (tx) => {
    const createdParcel = await templateRepository.create(createData, tx);
    await recordAudit({
      userId,
      principalType: requestUser.principalType,
      action: AuditAction.CREATE,
      entityType: AuditEntityType.PARCEL,
      entityId: parseId(createdParcel.id.toString()),
      newValues: createdParcel,
    }, tx);
    return createdParcel;
  });
};

export const list = async (query: ListParcelTemplatesQuery) => {
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const filters = {
    ...(query.search !== undefined && { search: query.search }),
    ...(query.status !== undefined && { status: query.status }),
  };
  const [data, total] = await Promise.all([
    templateRepository.findMany(filters, skip, take),
    templateRepository.count(filters),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

export const getById = async (id: string) => {
  const template = await templateRepository.findById(parseId(id));
  if (!template) throw new Error("Parcel template not found");
  return template;
};

export const update = async (id: string, data: UpdateTemplateDto, requestUser: AuthUser) => {
  const templateId = parseId(id);
  const oldParcel = await templateRepository.findById(templateId);
  if (!oldParcel) throw new Error("Parcel template not found");

  if (data.name !== undefined) {
    const duplicate = await templateRepository.findByName(data.name);
    if (duplicate && duplicate.id !== templateId) {
      throw new Error("A parcel template with this name already exists");
    }
  }

  if (data.items) {
    await validateItems(data.items);
  }

  const updateData: UpdateTemplateData = {
    ...(data.name !== undefined && { name: data.name }),
    ...(data.description !== undefined && { description: data.description }),
    ...(data.status !== undefined && { status: data.status }),
    ...(data.items && {
      items: data.items.map((i) => ({
        itemId: parseId(i.itemId),
        quantity: i.quantity,
      })),
    }),
  };

  const userId = parseId(requestUser.sub);
  return prisma.$transaction(async (tx) => {
    const updatedParcel = await templateRepository.update(templateId, updateData, tx);
    await recordAudit({
      userId,
      principalType: requestUser.principalType,
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.PARCEL,
      entityId: templateId,
      oldValues: oldParcel,
      newValues: updatedParcel
    }, tx);
    return updatedParcel;
  });
};

export const archive = async (id: string, requestUser: AuthUser) => {
  const templateId = parseId(id);
  const oldParcel = await templateRepository.findById(templateId);
  if (!oldParcel) throw new Error("Parcel template not found");
  const userId = parseId(requestUser.sub);
  await prisma.$transaction(async (tx) => {
    const archivedParcel = await templateRepository.archive(templateId, tx);
    await recordAudit({
      userId,
      principalType: requestUser.principalType,
      action: AuditAction.SUSPEND,
      entityType: AuditEntityType.PARCEL,
      entityId: parseId(templateId.toString()),
      oldValues: { status: oldParcel.status },
      newValues: { status: archivedParcel.status },
    }, tx);
  });
};