import { z } from "zod";
import { UserRole } from "../../../generated/prisma/enums.js";
import { idSchema, phoneSchema } from "../../../common/schemas/common.schema.js";

const userFieldsSchema = z.object({
  fullName: z.string({ message: "Full name is required" })
    .min(3, { message: "Full name must be at least 3 characters" })
    .max(150, { message: "Full name cannot exceed 150 characters" }),
  email: z.email(),
  role: z.enum(UserRole),
  branchId: idSchema.optional(),
  phone: phoneSchema.optional(),
}).strict();

export const createUserSchema = userFieldsSchema.superRefine((data, ctx) => {
  if (data.role === UserRole.BRANCH_MANAGER && data.branchId === undefined) {
    ctx.addIssue({
      code: "custom",
      path: ["branchId"],
      message: "Branch is required for branch managers",
    });
  }
});

export const updateUserSchema = userFieldsSchema
  .partial()
  .extend({ branchId: idSchema.nullable().optional() })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field must be provided",
  })
  .superRefine((data, ctx) => {
    if (data.role === UserRole.BRANCH_MANAGER && data.branchId === null) {
      ctx.addIssue({
        code: "custom",
        path: ["branchId"],
        message: "Branch is required for branch managers",
      });
    }
  });

export const listUsersQuerySchema = z.object({
  search: z.string().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});
