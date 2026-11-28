import { prisma } from "../../../lib/prisma.js";
import type { CreateTransactionData } from "./transaction.type.js";

const includeRelations = {
  sourceAccount: true,
  destinationAccount: true,
  project: true,
  expenseCategory: true,
  donation: true,
  createdBy: { select: { id: true, fullName: true } },
};

export const create = async (data: CreateTransactionData) =>
  prisma.financialTransaction.create({
    data,
    include: includeRelations,
  });

export const findMany = async () =>
  prisma.financialTransaction.findMany({
    include: includeRelations,
    orderBy: { createdAt: "desc" },
  });

export const findById = async (id: bigint) =>
  prisma.financialTransaction.findUnique({
    where: { id },
    include: includeRelations,
  });