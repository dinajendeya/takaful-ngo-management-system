import type { Request, Response } from "express";
import * as distributionService from "./distribution.service.js";
import { serialize } from "../../../common/utils/serializer.js";
import {
  createDistributionSchema,
  createMonetaryDistributionSchema,
  distributionIdParamsSchema,
  listDistributionsQuerySchema,
} from "./distribution.schema.js";

type DistributionParams = { id: string };
type DistributionProjectParams = { projectId: string };

export const create = async (req: Request, res: Response) => {
  const data = createDistributionSchema.parse(req.body);
  const distribution = await distributionService.create(data, (req as any).user);
  return res.status(201).json({ success: true, data: serialize(distribution) });
};

export const createMonetary = async (req: Request, res: Response) => {
  const data = createMonetaryDistributionSchema.parse(req.body);
  const distribution = await distributionService.createMonetary(data, (req as any).user);
  return res.status(201).json({ success: true, data: serialize(distribution) });
};

export const findAll = async (req: Request, res: Response) => {
  const query = listDistributionsQuerySchema.parse(req.query);
  const result = await distributionService.list(query, (req as any).user);
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findMonetary = async (req: Request, res: Response) => {
  const query = listDistributionsQuerySchema.parse(req.query);
  const result = await distributionService.list(
    { ...query, monetaryOnly: true, inventoryOnly: false },
    (req as any).user,
  );
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findInventory = async (req: Request, res: Response) => {
  const query = listDistributionsQuerySchema.parse(req.query);
  const result = await distributionService.list(
    { ...query, inventoryOnly: true, monetaryOnly: false },
    (req as any).user,
  );
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findProjectDistributions = async (
  req: Request<DistributionProjectParams>,
  res: Response,
) => {
  const query = listDistributionsQuerySchema.parse(req.query);
  const result = await distributionService.listForProject(
    req.params.projectId,
    query,
    (req as any).user,
  );
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findOne = async (req: Request<DistributionParams>, res: Response) => {
  distributionIdParamsSchema.parse(req.params);
  const distribution = await distributionService.getById(req.params.id, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(distribution) });
};