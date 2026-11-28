import { prisma } from "../../../lib/prisma.js";
import type { CreateAccountDto, UpdateAccountDto } from "./account.type.js";

export const create = async (data: CreateAccountDto) =>
  prisma.financialAccount.create({ data });

export const findMany = async () =>
  prisma.financialAccount.findMany({ orderBy: { name: "asc" } });

export const findById = async (id: bigint) =>
  prisma.financialAccount.findUnique({ where: { id } });

export const update = async (id: bigint, data: UpdateAccountDto) =>
  prisma.financialAccount.update({ where: { id }, data });

export const deactivate = async (id: bigint) =>
  prisma.financialAccount.update({ where: { id }, data: { isActive: false } });