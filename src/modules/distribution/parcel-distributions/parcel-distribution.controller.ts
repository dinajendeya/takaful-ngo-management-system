import type { Request, Response } from "express";
import { serialize } from "../../../common/utils/serializer.js";
import * as parcelDistributionService from "./parcel-distribution.service.js";
import type { CreateParcelDistributionDto } from "./parcel-distribution.types.js";

export const create = async (
  req: Request<Record<string, never>, unknown, CreateParcelDistributionDto>,
  res: Response,
) => {
  const distribution = await parcelDistributionService.create(req.body, req.user!);
  return res.status(201).json({ success: true, data: serialize(distribution) });
};
