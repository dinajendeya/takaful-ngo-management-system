import type { Request, Response } from "express";
import * as transactionService from "./transaction.service.js";
import { serialize } from "../../../common/utils/serializer.js";
import type {
  CreateAdjustmentDto,
  CreateAllocationDto,
  CreateTransferDto,
  ListTransactionsQuery,
  TransactionParams,
} from "./transaction.type.js";

export const createTransfer = async (
  req: Request<{}, unknown, CreateTransferDto>,
  res: Response,
) => {
  const transaction = await transactionService.createTransfer(req.body, (req as any).user);
  return res.status(201).json({ success: true, data: serialize(transaction) });
};

export const createAllocation = async (
  req: Request<{}, unknown, CreateAllocationDto>,
  res: Response,
) => {
  const transaction = await transactionService.createAllocation(req.body, (req as any).user);
  return res.status(201).json({ success: true, data: serialize(transaction) });
};

export const createAdjustment = async (
  req: Request<{}, unknown, CreateAdjustmentDto>,
  res: Response,
) => {
  const transaction = await transactionService.createAdjustment(req.body, (req as any).user);
  return res.status(201).json({ success: true, data: serialize(transaction) });
};

export const findAll = async (req: Request, res: Response) => {
  const result = await transactionService.list(
    req.query as unknown as ListTransactionsQuery,
    (req as any).user,
  );
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findOne = async (req: Request<TransactionParams>, res: Response) => {
  const transaction = await transactionService.getById(req.params.id, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(transaction) });
};