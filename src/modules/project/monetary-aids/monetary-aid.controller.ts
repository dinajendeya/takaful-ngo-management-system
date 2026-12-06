import type { Request, Response } from "express";
import { serialize } from "../../../common/utils/serializer.js";
import * as monetaryAidService from "./monetary-aid.service.js";

type ProjectParams = { projectId: string };

export const create = async (req: Request<ProjectParams>, res: Response) => {
  const aid = await monetaryAidService.create(req.params.projectId, req.body, (req as any).user);
  return res.status(201).json({ success: true, data: serialize(aid) });
};

export const listByProject = async (req: Request<ProjectParams>, res: Response) => {
  const aids = await monetaryAidService.listByProject(req.params.projectId, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(aids) });
};
