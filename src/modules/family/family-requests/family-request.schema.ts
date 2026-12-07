import { z } from "zod";
import { updateFamilySchema } from "../families/family.schema.js";
import { updateAssessmentSchema } from "../family-assessments/family-assessment.schema.js";
import { createFamilyMemberSchema, updateFamilyMemberSchema } from "../family-members/family-member.schema.js";
import { idSchema } from "../../../common/schemas/common.schema.js";
import { paginationSchema } from "../../../common/schemas/pagination.schema.js";

const titleSchema = z.string({ message: "Title is required" }).trim()
  .min(3, { message: "Title must be at least 3 characters" }).max(200, { message: "Title cannot exceed 200 characters" });

export const updatingFamilyRequestSchema =
  z.object({
    title: titleSchema,
    family: updateFamilySchema.omit({ password: true }).optional(),
    assessment: updateAssessmentSchema.optional(),
    membersToCreate: z.array(createFamilyMemberSchema).default([]),
    membersToUpdate: z.array(updateFamilyMemberSchema.safeExtend({ id: idSchema })).default([]),
    membersToDelete: z.array(idSchema).default([]),
    justification: z.string().trim().max(1000, { message: "Justification cannot exceed 1000 characters" }).optional(),
  });

export const approveFamilyRequestSchema = z.object({
  reviewNotes: z.string().trim().max(1000, { message: "Review notes cannot exceed 1000 characters" }).optional(),
}).default({});

export const rejectFamilyRequestSchema = z.object({
  rejectionReason: z.string({ message: "Rejection reason is required" }).trim()
  .min(5, { message: "Rejection reason must be at least 5 characters" }).max(1000, { message: "Rejection reason cannot exceed 1000 characters" }),
});

export const cancelFamilyRequestSchema = z.object({
  reason: z.string().trim().max(1000, { message: "Reason cannot exceed 1000 characters" }).optional(),
}).default({});

export const listFamilyRequestsQuerySchema = paginationSchema;

