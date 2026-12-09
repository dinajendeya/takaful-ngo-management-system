import type { Request, Response } from "express";
import { serialize } from "../../../common/utils/serializer.js";
import * as monetaryDistributionService from "./monetary-distribution.service.js";
import type { CreateMonetaryDistributionDto } from "./monetary-distribution.types.js";

export const create = async (
  req: Request<Record<string, never>, unknown, CreateMonetaryDistributionDto>,
  res: Response,
) => {
  const distribution = await monetaryDistributionService.create(req.body, req.user!);
  return res.status(201).json({ success: true, data: serialize(distribution) });
};
