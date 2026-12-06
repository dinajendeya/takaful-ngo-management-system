import type { Request, Response } from "express";
import * as projectService from "./project.service.js";
import { serialize } from "../../../common/utils/serializer.js";
import type {
  CreateProjectDto,
  ListProjectsQuery,
  ProjectParams,
  UpdateProjectDto,
} from "./project.types.js";

export const create = async (req: Request<{}, unknown, CreateProjectDto>, res: Response) => {
  const project = await projectService.create(req.body, (req as any).user);
  return res.status(201).json({ success: true, data: serialize(project) });
};

export const findAll = async (req: Request, res: Response) => {
  const result = await projectService.list(req.query as unknown as ListProjectsQuery);
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findOne = async (req: Request<ProjectParams>, res: Response) => {
  const project = await projectService.getById(req.params.id);
  return res.status(200).json({ success: true, data: serialize(project) });
};

export const update = async (
  req: Request<ProjectParams, unknown, UpdateProjectDto>,
  res: Response,
) => {
  const project = await projectService.update(req.params.id, req.body, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(project) });
};

export const cancel = async (req: Request<ProjectParams>, res: Response) => {
  const project = await projectService.cancel(req.params.id, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(project) });
};
