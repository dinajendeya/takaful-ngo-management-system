import { createBranchSchema, updateBranchSchema, listBranchesQuerySchema } from "./branch.schema.js";
import { z } from "zod";
import type { GazaGovernorate } from "../../generated/prisma/enums.js";
export type CreateBranchDto =
  z.infer<typeof createBranchSchema>;

export type UpdateBranchDto =
  z.infer<typeof updateBranchSchema>;

export type ListBranchesQuery = z.infer<typeof listBranchesQuerySchema>;

export type BranchFilters = {
  search?: string;
  governorate?: GazaGovernorate;
  isActive?: boolean;
};

export type CreateBranchData = {
  name: string;
  governorate: GazaGovernorate;
  address?: string | undefined;
  phone?: string | undefined;
};

export type UpdateBranchData = {
  name?: string | undefined;
  governorate?: GazaGovernorate | undefined;
  address?: string | undefined;
  phone?: string | undefined;
};