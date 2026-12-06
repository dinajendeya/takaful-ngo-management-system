import type { Request, Response } from "express";
import { serialize } from "../../../common/utils/serializer.js";
import * as distributionService from "./distribution.service.js";
import type { ListDistributionsQuery } from "./distribution.types.js";

type ProjectParams = { projectId: string };
type DistributorParams = { distributorId: string };

const getListQuery = (req: Request): ListDistributionsQuery => ({
  page: Number(req.query.page),
  limit: Number(req.query.limit),
});

export const findAll = async (req: Request, res: Response) => {
  const result = await distributionService.findAll(getListQuery(req), (req as any).user);
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findByProject = async (req: Request<ProjectParams>, res: Response) => {
  const result = await distributionService.findByProject(
    req.params.projectId,
    getListQuery(req),
    (req as any).user,
  );
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findByDistributor = async (req: Request<DistributorParams>, res: Response) => {
  const result = await distributionService.findByDistributor(
    req.params.distributorId,
    getListQuery(req),
    (req as any).user,
  );
  return res.status(200).json({ success: true, ...serialize(result) });
};

