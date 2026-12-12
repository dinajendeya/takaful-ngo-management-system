import { AppError } from "../../common/utils/AppError.js";
import { parseId } from "../../common/utils/parseId.js";
import { recordAudit } from "../../common/utils/audit.js";
import { buildPaginationMeta, getPagination } from "../../common/utils/pagination.js";
import type { AuthUser } from "../../common/types/auth-user.js";
import { Prisma } from "../../generated/prisma/client.js";
import {
  AuditAction,
  AuditEntityType,
  ProjectExpenseCategory,
  ProjectStatus,
  UserRole,
  VolunteerStatus,
} from "../../generated/prisma/enums.js";
import { prisma } from "../../lib/prisma.js";
import * as projectExpenseService from "../project/expenses/expense.service.js";
import * as projectFundRepository from "../project/project-funds/fund.repository.js";
import * as volunteerRepository from "./volunteer.repository.js";
import type {
  ApplyVolunteerDto,
  AssignVolunteerDto,
  CancelVolunteerDto,
  ListVolunteersQuery,
  PayStipendDto,
  ReviewVolunteerDto,
} from "./volunteer.types.js";

const isUniqueConstraintViolation = (
  error: unknown,
): error is Prisma.PrismaClientKnownRequestError =>
  error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";

const requireStaffRole = (actor: AuthUser) => {
  if (
    actor.role !== UserRole.ADMIN
    && actor.role !== UserRole.HR
    && actor.role !== UserRole.PROJECT_MANAGER
  ) {
    throw new AppError("Forbidden", 403);
  }
};

const projectManagerScope = (actor: AuthUser) => {
  requireStaffRole(actor);
  return actor.role === UserRole.PROJECT_MANAGER ? parseId(actor.sub) : undefined;
};

export const apply = async (data: ApplyVolunteerDto) => {
  try {
    return await prisma.$transaction(async (tx) => {
      if (await volunteerRepository.findByEmail(data.email, tx)) {
        throw new AppError("A volunteer with this email already exists", 409);
      }

      const volunteer = await volunteerRepository.create(data, tx);
      await recordAudit({
        userId: volunteer.id,
        principalType: "VOLUNTEER",
        action: AuditAction.CREATE,
        entityType: AuditEntityType.VOLUNTEER,
        entityId: volunteer.id,
        newValues: volunteer,
      }, tx);
      return volunteer;
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (isUniqueConstraintViolation(error)) {
      throw new AppError("A volunteer with this email already exists", 409);
    }
    throw error;
  }
};

export const review = async (
  idValue: string,
  data: ReviewVolunteerDto,
  actor: AuthUser,
) => {
  const volunteerId = parseId(idValue);
  const reviewerId = parseId(actor.sub);

  return prisma.$transaction(async (tx) => {
    const oldVolunteer = await volunteerRepository.findById(volunteerId, tx);
    if (!oldVolunteer) throw new AppError("Volunteer not found", 404);
    if (oldVolunteer.status !== VolunteerStatus.PENDING) {
      throw new AppError("Only pending volunteers can be reviewed", 400);
    }

    const result = await volunteerRepository.reviewPending(volunteerId, {
      status: data.status,
      reviewerId,
      ...(data.rejectionReason !== undefined && { rejectionReason: data.rejectionReason }),
    }, tx);
    if (result.count !== 1) {
      throw new AppError("Volunteer is no longer pending review", 400);
    }

    const volunteer = await volunteerRepository.findById(volunteerId, tx);
    if (!volunteer) throw new AppError("Volunteer could not be retrieved after review", 500);
    await recordAudit({
      userId: reviewerId,
      principalType: actor.principalType,
      action: data.status === VolunteerStatus.APPROVED ? AuditAction.APPROVE : AuditAction.REJECT,
      entityType: AuditEntityType.VOLUNTEER,
      entityId: volunteerId,
      oldValues: oldVolunteer,
      newValues: volunteer,
    }, tx);
    return volunteer;
  });
};

export const cancel = async (idValue: string, data: CancelVolunteerDto) => {
  const volunteerId = parseId(idValue);

  return prisma.$transaction(async (tx) => {
    const oldVolunteer = await volunteerRepository.findById(volunteerId, tx);
    if (!oldVolunteer) throw new AppError("Volunteer not found", 404);
    if (oldVolunteer.email !== data.email) throw new AppError("Forbidden", 403);
    if (oldVolunteer.status !== VolunteerStatus.PENDING) {
      throw new AppError("Only pending volunteer applications can be cancelled", 400);
    }

    const result = await volunteerRepository.cancelPending(volunteerId, data.email, tx);
    if (result.count !== 1) {
      throw new AppError("Only pending volunteer applications can be cancelled", 400);
    }

    const volunteer = await volunteerRepository.findById(volunteerId, tx);
    if (!volunteer) throw new AppError("Volunteer could not be retrieved after cancellation", 500);
    await recordAudit({
      userId: volunteerId,
      principalType: "VOLUNTEER",
      action: AuditAction.CANCEL,
      entityType: AuditEntityType.VOLUNTEER,
      entityId: volunteerId,
      oldValues: { status: oldVolunteer.status },
      newValues: { status: VolunteerStatus.CANCELLED },
    }, tx);
    return volunteer;
  });
};

export const assign = async (
  idValue: string,
  data: AssignVolunteerDto,
  actor: AuthUser,
) => {
  requireStaffRole(actor);
  const volunteerId = parseId(idValue);
  const projectId = parseId(data.projectId);
  const userId = parseId(actor.sub);

  try {
    return await prisma.$transaction(async (tx) => {
      const volunteer = await volunteerRepository.findById(volunteerId, tx);
      if (!volunteer) throw new AppError("Volunteer not found", 404);
      if (volunteer.status !== VolunteerStatus.APPROVED) {
        throw new AppError("Only approved volunteers can be assigned", 400);
      }

      const project = await volunteerRepository.findProjectById(projectId, tx);
      if (!project) throw new AppError("Project not found", 404);
      if (project.status !== ProjectStatus.ACTIVE) {
        throw new AppError("Volunteers can only be assigned to active projects", 400);
      }
      if (actor.role === UserRole.PROJECT_MANAGER && project.projectManagerId !== userId) {
        throw new AppError("Forbidden", 403);
      }

      if (await volunteerRepository.findAssignment(volunteerId, projectId, tx)) {
        throw new AppError("Volunteer is already assigned to this project", 409);
      }

      const assignment = await volunteerRepository.createAssignment({
        volunteerId,
        projectId,
        assignedById: userId,
      }, tx);
      await recordAudit({
        userId,
        principalType: actor.principalType,
        action: AuditAction.ASSIGN,
        entityType: AuditEntityType.VOLUNTEER_ASSIGNMENT,
        entityId: assignment.id,
        projectId,
        newValues: assignment,
      }, tx);
      return assignment;
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    if (isUniqueConstraintViolation(error)) {
      throw new AppError("Volunteer is already assigned to this project", 409);
    }
    throw error;
  }
};

export const payStipend = async (
  idValue: string,
  data: PayStipendDto,
  actor: AuthUser,
) => {
  const volunteerId = parseId(idValue);
  const projectFundId = parseId(data.projectFundId);

  return prisma.$transaction(async (tx) => {
    const volunteer = await volunteerRepository.findById(volunteerId, tx);
    if (!volunteer) throw new AppError("Volunteer not found", 404);
    if (volunteer.status !== VolunteerStatus.APPROVED) {
      throw new AppError("Only approved volunteers can receive stipends", 400);
    }

    const projectFund = await projectFundRepository.findForPosting(projectFundId, tx);
    if (!projectFund) throw new AppError("Project fund not found", 404);
    if (projectFund.project.status !== ProjectStatus.ACTIVE) {
      throw new AppError("Only active projects can pay volunteer stipends", 400);
    }

    const assignment = await volunteerRepository.findAssignment(
      volunteerId,
      projectFund.projectId,
      tx,
    );
    if (!assignment) {
      throw new AppError("Volunteer is not assigned to this project", 400);
    }

    const description = `Volunteer stipend: ${volunteer.fullName}${
      data.notes ? ` - ${data.notes}` : ""
    }`;
    const expense = await projectExpenseService.create({
      projectFundId: data.projectFundId,
      category: ProjectExpenseCategory.VOLUNTEERS,
      amount: data.amount,
      description,
      volunteerId,
    }, actor, tx);

    await recordAudit({
      userId: parseId(actor.sub),
      principalType: actor.principalType,
      action: AuditAction.EXPENSE,
      entityType: AuditEntityType.VOLUNTEER,
      entityId: volunteerId,
      projectId: projectFund.projectId,
      newValues: expense,
    }, tx);

    return expense;
  });
};

export const list = async (actor: AuthUser, query: ListVolunteersQuery) => {
  const managerId = projectManagerScope(actor);
  const { skip, take, page, limit } = getPagination(query.page, query.limit);
  const filters = {
    ...(query.status !== undefined && { status: query.status }),
    ...(query.projectId !== undefined && { projectId: parseId(query.projectId) }),
    ...(managerId !== undefined && { projectManagerId: managerId }),
  };
  const [data, total] = await Promise.all([
    volunteerRepository.findMany(filters, skip, take),
    volunteerRepository.count(filters),
  ]);
  return { data, meta: buildPaginationMeta(total, page, limit) };
};

export const getById = async (idValue: string, actor: AuthUser) => {
  const managerId = projectManagerScope(actor);
  const volunteer = await volunteerRepository.findManyWithScope(parseId(idValue), managerId);
  if (!volunteer) throw new AppError("Volunteer not found", 404);
  return volunteer;
};
