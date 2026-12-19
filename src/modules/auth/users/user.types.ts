import type { z } from "zod";
import type { createUserSchema, listUsersQuerySchema, updateUserSchema } from "./user.schema.js";
import type { UserRole } from "@generated/enums.js";

export type CreateUserDto = z.infer<typeof createUserSchema>;
export type UpdateUserDto = z.infer<typeof updateUserSchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;

export type UserFilters = {
  search?: string;
  roles?: UserRole[];
};

export type CreateUserData = {
  fullName: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  branchId?: bigint;
  phone?: string;
};
