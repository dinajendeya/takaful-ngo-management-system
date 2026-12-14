import type { Request, Response } from "express";
import { serialize } from "../../../common/utils/serializer.js";
import type {
  ContractUserParams,
  CreateContractDto,
  ListContractsQuery,
} from "./contract.types.js";
import * as contractService from "./contract.service.js";

export const create = async (
  req: Request<{}, unknown, CreateContractDto>,
  res: Response,
) => {
  const { userId, ...data } = req.body;
  const contract = await contractService.createContract(userId, data, (req as any).user);
  return res.status(201).json({ success: true, data: serialize(contract) });
};

export const findAll = async (req: Request, res: Response) => {
  const result = await contractService.listContracts(
    req.query as unknown as ListContractsQuery,
  );
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findActive = async (req: Request<ContractUserParams>, res: Response) => {
  const contract = await contractService.getActiveContract(req.params.userId);
  return res.status(200).json({ success: true, data: serialize(contract) });
};
