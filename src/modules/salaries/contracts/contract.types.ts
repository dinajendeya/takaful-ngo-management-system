import type { z } from "zod";
import type {
  contractIdParamsSchema,
  contractUserParamsSchema,
  createContractSchema,
  listContractsQuerySchema,
} from "./contract.schema.js";

export type CreateContractDto = z.infer<typeof createContractSchema>;
export type CreateContractData = Omit<CreateContractDto, "userId">;
export type ContractUserParams = z.infer<typeof contractUserParamsSchema>;
export type ContractIdParams = z.infer<typeof contractIdParamsSchema>;
export type ListContractsQuery = z.infer<typeof listContractsQuerySchema>;

export type ContractFilters = {
  userId?: bigint;
};
