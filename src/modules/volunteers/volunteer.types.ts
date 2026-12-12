import type { z } from "zod";
import type {
  applyVolunteerSchema,
  assignVolunteerSchema,
  cancelVolunteerSchema,
  listVolunteersQuerySchema,
  payStipendSchema,
  reviewVolunteerSchema,
} from "./volunteer.schema.js";

export type ApplyVolunteerDto = z.infer<typeof applyVolunteerSchema>;
export type ReviewVolunteerDto = z.infer<typeof reviewVolunteerSchema>;
export type CancelVolunteerDto = z.infer<typeof cancelVolunteerSchema>;
export type AssignVolunteerDto = z.infer<typeof assignVolunteerSchema>;
export type PayStipendDto = z.infer<typeof payStipendSchema>;
export type ListVolunteersQuery = z.infer<typeof listVolunteersQuerySchema>;
