import type { z } from "zod";
import type { createUserSchema, listUsersQuerySchema, updateUserSchema } from "./user.schema.js";

export type CreateUserDto = z.infer<typeof createUserSchema>;
export type UpdateUserDto = z.infer<typeof updateUserSchema>;
export type ListUsersQuery = z.infer<typeof listUsersQuerySchema>;

export type UserFilters = {
  search?: string;
};
