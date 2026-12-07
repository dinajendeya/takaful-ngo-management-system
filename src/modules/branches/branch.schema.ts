import { z } from "zod";
import { GazaGovernorate } from "../../generated/prisma/enums.js";
import { idSchema } from "../../common/schemas/common.schema.js";

export const createBranchSchema = z.object({
  name: z
    .string({message: "Branch name is required",})
    .min(3, {message:"Branch name must be at least 3 characters",})
    .max(150, {message:"Branch name cannot exceed 150 characters",}),
  governorate: z.enum(GazaGovernorate, { message: "Please select a valid Gaza governorate"}),
  address: z.string().max(500, {message: "Address cannot exceed 500 characters",}).optional(),
  phone: z.string().regex(/^(\+970|0)?5\d{8}$/,{message:"Please provide a valid Palestinian mobile number",}).optional(),
});

export const updateBranchSchema =
  createBranchSchema.partial();

export const branchIdParamsSchema = z.object({
  id: idSchema,
});

export const listBranchesQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  search: z.string().trim().min(1).max(150).optional(),
  governorate: z.enum(GazaGovernorate).optional(),
  isActive: z.enum(["true", "false"]).transform((value) => value === "true").optional(),
});

