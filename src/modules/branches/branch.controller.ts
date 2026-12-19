import type { Request, Response } from "express";
import * as branchService from "./branch.service.js";
import { serialize } from "../../common/utils/serializer.js";
import type { ListBranchesQuery } from "./branch.types.js";

type BranchParams = { id: string };

export const create = async (req: Request, res: Response) => {
  const branch = await branchService.createBranch(req.body, req.user!);
  return res.status(201).json({ success: true, data: serialize(branch) });
};

export const findAll = async (req: Request, res: Response) => {
  const query = req.query as unknown as ListBranchesQuery;
  const result = await branchService.getBranches(req.user!, query);
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findOne = async (req: Request<BranchParams>, res: Response) => {
  const branch = await branchService.getBranchById(req.params.id, req.user!);
  return res.status(200).json({ success: true, data: serialize(branch) });
};

export const statistics = async (req: Request<BranchParams>, res: Response) => {
  const statistics = await branchService.getBranchStatistics(req.params.id, req.user!);
  return res.status(200).json({ success: true, data: serialize(statistics) });
};

export const update = async (req: Request<BranchParams>, res: Response) => {
  const branch = await branchService.updateBranch(req.params.id, req.body, req.user!);
  return res.status(200).json({ success: true, data: serialize(branch) });
};

export const activate = async (req: Request<BranchParams>, res: Response) => {
  const branch = await branchService.activateBranch(req.params.id, req.user!);
  return res.status(200).json({ success: true, data: serialize(branch) });
};

export const deactivate = async (req: Request<BranchParams>, res: Response) => {
  const branch = await branchService.deactivateBranch(req.params.id, req.user!);
  return res.status(200).json({ success: true, data: serialize(branch) });
};