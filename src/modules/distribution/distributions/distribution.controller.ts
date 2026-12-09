import type { Request, Response } from "express";
import { serialize } from "../../../common/utils/serializer.js";
import * as distributionService from "./distribution.service.js";
import type { ListDistributionsQuery } from "./distribution.types.js";

type IdParams = { id: string };

export const findAll = async (req: Request, res: Response) => {
  const result = await distributionService.list(
    req.query as unknown as ListDistributionsQuery,
    req.user!,
  );
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findOne = async (req: Request<IdParams>, res: Response) => {
  const distribution = await distributionService.getById(req.params.id, req.user!);
  return res.status(200).json({ success: true, data: serialize(distribution) });
};
