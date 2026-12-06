import type { Request, Response } from "express";
import * as fundService from "./fund.service.js";
import { serialize } from "../../../common/utils/serializer.js";
import type { ListProjectFundsQuery, ProjectFundParams } from "./fund.types.js";

export const findAll = async (req: Request, res: Response) => {
  const result = await fundService.list(
    req.query as unknown as ListProjectFundsQuery,
    (req as any).user,
  );
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findOne = async (req: Request<ProjectFundParams>, res: Response) => {
  const projectFund = await fundService.getById(req.params.id, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(projectFund) });
};