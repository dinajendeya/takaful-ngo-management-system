import { prisma } from "../../lib/prisma.js";
import type { Prisma } from "../../generated/prisma/client.js";
import { VolunteerStatus } from "../../generated/prisma/enums.js";
import type { ApplyVolunteerDto } from "./volunteer.types.js";

import type { DbClient } from "../../common/types/db-client.type.js";

export type VolunteerFilters = {
  status?: VolunteerStatus;
  projectId?: bigint;
  projectManagerId?: bigint;
};

const includeRelations = (projectManagerId?: bigint) => ({
  reviewedBy: { select: { id: true, fullName: true } },
  assignments: {
    ...(projectManagerId !== undefined && {
      where: { project: { projectManagerId } },
    }),
    include: {
      project: {
        select: { id: true, name: true, status: true, projectManagerId: true },
      },
      assignedBy: { select: { id: true, fullName: true } },
    },
    orderBy: { assignedAt: "desc" as const },
  },
});

const buildWhere = (filters: VolunteerFilters): Prisma.VolunteerWhereInput => ({
  ...(filters.status !== undefined && { status: filters.status }),
  ...((filters.projectId !== undefined || filters.projectManagerId !== undefined) && {
    assignments: {
      some: {
        ...(filters.projectId !== undefined && { projectId: filters.projectId }),
        ...(filters.projectManagerId !== undefined && {
          project: { projectManagerId: filters.projectManagerId },
        }),
      },
    },
  }),
});

export const create = (data: ApplyVolunteerDto, tx: DbClient) =>
  tx.volunteer.create({
    data: {
      fullName: data.fullName,
      email: data.email,
      phone: data.phone,
      ...(data.skills !== undefined && { skills: data.skills }),
    },
    include: includeRelations(),
  });

export const findById = (id: bigint, tx: DbClient = prisma) =>
  tx.volunteer.findUnique({
    where: { id },
    include: includeRelations(),
  });

export const findByEmail = (email: string, tx: DbClient = prisma) =>
  tx.volunteer.findUnique({ where: { email } });

export const reviewPending = (
  id: bigint,
  data: {
    status: VolunteerStatus;
    reviewerId: bigint;
    rejectionReason?: string;
  },
  tx: Prisma.TransactionClient,
) =>
  tx.volunteer.updateMany({
    where: { id, status: VolunteerStatus.PENDING },
    data: {
      status: data.status,
      reviewedById: data.reviewerId,
      reviewedAt: new Date(),
      rejectionReason: data.status === VolunteerStatus.REJECTED
        ? data.rejectionReason ?? null
        : null,
    },
  });

export const cancelPending = (
  id: bigint,
  email: string,
  tx: Prisma.TransactionClient,
) =>
  tx.volunteer.updateMany({
    where: { id, email, status: VolunteerStatus.PENDING },
    data: { status: VolunteerStatus.CANCELLED },
  });

export const findProjectById = (id: bigint, tx: DbClient = prisma) =>
  tx.project.findUnique({
    where: { id },
    select: { id: true, name: true, status: true, projectManagerId: true },
  });

export const findAssignment = (volunteerId: bigint, projectId: bigint, tx: DbClient = prisma) =>
  tx.volunteerAssignment.findUnique({
    where: { volunteerId_projectId: { volunteerId, projectId } },
  });

export const createAssignment = (
  data: { volunteerId: bigint; projectId: bigint; assignedById: bigint },
  tx: Prisma.TransactionClient,
) =>
  tx.volunteerAssignment.create({
    data,
    include: {
      volunteer: { select: { id: true, fullName: true, email: true } },
      project: { select: { id: true, name: true, status: true, projectManagerId: true } },
      assignedBy: { select: { id: true, fullName: true, role: true } },
    },
  });

export const findMany = (
  filters: VolunteerFilters,
  skip: number,
  take: number,
) =>
  prisma.volunteer.findMany({
    where: buildWhere(filters),
    include: includeRelations(filters.projectManagerId),
    orderBy: { createdAt: "desc" },
    skip,
    take,
  });

export const count = (filters: VolunteerFilters) =>
  prisma.volunteer.count({ where: buildWhere(filters) });

export const findManyWithScope = (
  id: bigint,
  projectManagerId?: bigint,
) =>
  prisma.volunteer.findFirst({
    where: {
      id,
      ...(projectManagerId !== undefined && {
        assignments: { some: { project: { projectManagerId } } },
      }),
    },
    include: includeRelations(projectManagerId),
  });
