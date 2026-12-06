import type { Request, Response } from "express";
import { serialize } from "../../../common/utils/serializer.js";
import type { ListDistributionsQuery } from "../distributions/distribution.types.js";
import * as monetaryDistributionService from "./monetary-distribution.service.js";
import type { CreateMonetaryDistributionDto } from "./monetary-distribution.types.js";

type IdParams = { id: string };
type ProjectParams = { projectId: string };
type DistributorParams = { distributorId: string };

const getListQuery = (req: Request): ListDistributionsQuery => ({
  page: Number(req.query.page),
  limit: Number(req.query.limit),
});

export const findAll = async (req: Request, res: Response) => {
  const result = await monetaryDistributionService.findAll(getListQuery(req), (req as any).user);
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findOne = async (req: Request<IdParams>, res: Response) => {
  const distribution = await monetaryDistributionService.findOne(req.params.id, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(distribution) });
};

export const findByProject = async (req: Request<ProjectParams>, res: Response) => {
  const result = await monetaryDistributionService.findByProject(
    req.params.projectId,
    getListQuery(req),
    (req as any).user,
  );
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findByDistributor = async (req: Request<DistributorParams>, res: Response) => {
  const result = await monetaryDistributionService.findByDistributor(
    req.params.distributorId,
    getListQuery(req),
    (req as any).user,
  );
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const create = async (
  req: Request<Record<string, never>, unknown, CreateMonetaryDistributionDto>,
  res: Response,
) => {
  const distribution = await monetaryDistributionService.create(req.body, (req as any).user);
  return res.status(201).json({ success: true, data: serialize(distribution) });
};

