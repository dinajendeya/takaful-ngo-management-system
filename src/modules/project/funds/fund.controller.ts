import type { Request, Response } from "express";
import * as fundService from "./fund.service.js";
import { serialize } from "../../../common/utils/serializer.js";
import { listProjectFundsQuerySchema } from "./fund.schema.js";

type Params = { id: string };

export const findAll = async (req: Request, res: Response) => {
  const query = listProjectFundsQuerySchema.parse(req.query);
  const result = await fundService.list(query, (req as any).user);
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findOne = async (req: Request<Params>, res: Response) => {
  const projectFund = await fundService.getById(req.params.id, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(projectFund) });
};