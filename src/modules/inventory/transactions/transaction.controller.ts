import type { Request, Response } from "express";
import * as transactionService from "./transaction.service.js";
import { serialize } from "../../../common/utils/serializer.js";
import type {
  CreateAdjustmentDto,
  CreateAllocationDto,
  CreatePackingDto,
  CreateTransferDto,
  ListTransactionsQuery,
} from "./transaction.types.js";

type Params = { id: string };

export const createTransfer = async (req: Request, res: Response) => {
  const transaction = await transactionService.createTransfer(req.body as CreateTransferDto, req.user!);
  return res.status(201).json({ success: true, data: serialize(transaction) });
};

export const createAllocation = async (req: Request, res: Response) => {
  const transaction = await transactionService.createAllocation(req.body as CreateAllocationDto, req.user!);
  return res.status(201).json({ success: true, data: serialize(transaction) });
};

export const createAdjustment = async (req: Request, res: Response) => {
  const transaction = await transactionService.createAdjustment(req.body as CreateAdjustmentDto, req.user!);
  return res.status(201).json({ success: true, data: serialize(transaction) });
};

export const createPacking = async (req: Request, res: Response) => {
  const transaction = await transactionService.createPacking(req.body as CreatePackingDto, req.user!);
  return res.status(201).json({ success: true, data: serialize(transaction) });
};

export const findAll = async (req: Request, res: Response) => {
  const query = req.query as unknown as ListTransactionsQuery;
  const result = await transactionService.list(query);
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findOne = async (req: Request<Params>, res: Response) => {
  const transaction = await transactionService.getById(req.params.id);
  return res.status(200).json({ success: true, data: serialize(transaction) });
};
