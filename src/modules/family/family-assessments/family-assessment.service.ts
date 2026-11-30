import { parseId } from "../../../common/utils/parseId.js";
import { recordAudit } from "../../../common/utils/audit.js";
import { PrincipalType, type AuthUser } from "../../../common/types/auth-user.js";
import { AuditAction, AuditEntityType } from "../../../generated/prisma/enums.js";
import { prisma } from "../../../lib/prisma.js";
import * as assessmentRepository from "./family-assessment.repository.js";
import { createAssessmentSchema, updateAssessmentSchema } from "./family-assessment.schema.js";
import { assertFamilyAccess } from "../family/family.service.js";

export const createAssessment = async (familyId: string, data: unknown, actor: AuthUser) => {
  const id = parseId(familyId);
  await assertFamilyAccess(id, actor, true);
  if (actor.principalType !== PrincipalType.USER) throw new Error("Forbidden");
  if (await assessmentRepository.findAssessmentByFamilyId(id)) throw new Error("Family assessment already exists");
  const payload = createAssessmentSchema.parse(data);
  const userId = parseId(actor.sub);
  return prisma.$transaction(async (tx) => {
    const assessment = await assessmentRepository.createAssessment({
      ...payload,
      assessedById: userId,
      familyId: id,
    }, tx);
    await recordAudit({
      userId,
      action: AuditAction.CREATE,
      entityType: AuditEntityType.FAMILY,
      entityId: parseId(id.toString()),
      newValues: {
        monthlyFamilyIncome: assessment.monthlyFamilyIncome.toString(),
        housingType: assessment.housingType,
      },
    }, tx);
    return assessment;
  });
};

export const getAssessment = async (familyId: string, actor: AuthUser) => {
  const id = parseId(familyId);
  await assertFamilyAccess(id, actor);
  const assessment = await assessmentRepository.findAssessmentByFamilyId(id);
  if (!assessment) throw new Error("Family assessment not found");
  return assessment;
};

export const updateAssessment = async (familyId: string, data: unknown, actor: AuthUser) => {
  const id = parseId(familyId);
  await assertFamilyAccess(id, actor, true);
  if (actor.principalType !== PrincipalType.USER) throw new Error("Forbidden");
  const payload = updateAssessmentSchema.parse(data);
  const current = await assessmentRepository.findAssessmentByFamilyId(id);
  if (!current) throw new Error("Family assessment not found");
  const userId = parseId(actor.sub);
  return prisma.$transaction(async (tx) => {
    const oldAssessment = await assessmentRepository.findAssessmentByFamilyId(id, tx);
    if (!oldAssessment) throw new Error("Family assessment not found");
    const updatedAssessment = await assessmentRepository.updateAssessmentByFamilyId(id, {
      ...payload,
      assessedById: userId,
    }, tx);
    await recordAudit({
      userId,
      action: AuditAction.UPDATE,
      entityType: AuditEntityType.FAMILY,
      entityId: parseId(id.toString()),
      oldValues: {
        monthlyFamilyIncome: oldAssessment.monthlyFamilyIncome.toString(),
      },
      newValues: {
        monthlyFamilyIncome: updatedAssessment.monthlyFamilyIncome.toString(),
      },
    }, tx);
    return updatedAssessment;
  });
};
