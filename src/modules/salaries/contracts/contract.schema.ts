import { z } from "zod";
import { idParamsSchema, idSchema } from "../../../common/schemas/common.schema.js";
import { paginationSchema } from "../../../common/schemas/pagination.schema.js";

export const contractUserParamsSchema = z.object({ userId: idSchema });

export const createContractSchema = z.object({
  userId: idSchema,
  baseAmount: z.number().positive(),
  currency: z.enum(["ILS", "USD", "JOD"]),
  effectiveFrom: z.coerce.date(),
  effectiveTo: z.coerce.date().nullable().optional(),
}).refine(
  (data) => data.effectiveTo === undefined || data.effectiveTo === null || data.effectiveTo >= data.effectiveFrom,
  { path: ["effectiveTo"], message: "Effective end date must be on or after the start date" },
);

export const listContractsQuerySchema = z.object({
  userId: idSchema.optional(),
}).extend(paginationSchema.shape);

export const contractIdParamsSchema = idParamsSchema;
