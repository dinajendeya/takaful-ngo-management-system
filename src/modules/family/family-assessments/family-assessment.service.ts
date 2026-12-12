import { parseId } from "../../../common/utils/parseId.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { AppError } from "../../../common/utils/AppError.js";
import type { AuthUser } from "../../../common/types/auth-user.js";
import { AuditAction, AuditEntityType } from "../../../generated/prisma/enums.js";
import { prisma } from "../../../lib/prisma.js";
import * as assessmentRepository from "./family-assessment.repository.js";
import { assertFamilyAccess } from "../families/family.service.js";
import type { CreateAssessmentDto, UpdateAssessmentDto } from "./family-assessment.types.js";

export const createAssessment = async (familyId: string, data: CreateAssessmentDto, actor: AuthUser) => {
  const id = parseId(familyId);
  const family = await assertFamilyAccess(id, actor, true);
  if (await assessmentRepository.findAssessmentByFamilyId(id)) {
    throw new AppError("Family assessment already exists", 409);
  }
  const payload = data;
  const userId = parseId(actor.sub);
  return prisma.$transaction(async (tx) => {
    const assessment = await assessmentRepository.createAssessment({
      ...payload,
      assessedById: userId,
      familyId: id,
    }, tx);
    await recordAudit({
      userId,
      principalType: actor.principalType,
      action: AuditAction.CREATE,
      entityType: AuditEntityType.FAMILY,
      entityId: parseId(id.toString()),
      branchId: family.branchId,
      newValues: assessment,
    }, tx);
    return assessment;
  });
};

export const getAssessment = async (familyId: string, actor: AuthUser) => {
  const id = parseId(familyId);
  await assertFamilyAccess(id, actor);
  const assessment = await assessmentRepository.findAssessmentByFamilyId(id);
  if (!assessment) throw new AppError("Family assessment not found", 404);
  return assessment;
};

export const updateAssessment = async (familyId: string, data: UpdateAssessmentDto, actor: AuthUser) => {
  const id = parseId(familyId);
  const family = await assertFamilyAccess(id, actor, true);
  const payload = data;
  const current = await assessmentRepository.findAssessmentByFamilyId(id);
  if (!current) throw new AppError("Family assessment not found", 404);
  const userId = parseId(actor.sub);
  return prisma.$transaction(async (tx) => {
    const oldAssessment = await assessmentRepository.findAssessmentByFamilyId(id, tx);
    if (!oldAssessment) throw new AppError("Family assessment not found", 404);
    const updatedAssessment = await assessmentRepository.updateAssessmentByFamilyId(id, {
      ...payload,
      assessedById: userId,
    }, tx);
    await recordAudit({
      userId,
      principalType: actor.principalType,
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.FAMILY,
      entityId: parseId(id.toString()),
      branchId: family.branchId,
      oldValues: oldAssessment,
      newValues: updatedAssessment,
    }, tx);
    return updatedAssessment;
  });
};
