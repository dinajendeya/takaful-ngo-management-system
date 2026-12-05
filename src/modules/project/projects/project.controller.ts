import type { Request, Response } from "express";
import * as projectService from "./project.service.js";
import { serialize } from "../../../common/utils/serializer.js";
import { createProjectSchema, listProjectsQuerySchema, updateProjectSchema } from "./project.schema.js";

type ProjectParams = { id: string };
type ProjectParcelParams = { id: string; parcelId: string };
type ProjectParcelsParams = { projectId: string };

export const create = async (req: Request, res: Response) => {
  const data = createProjectSchema.parse(req.body);
  const project = await projectService.create(data, (req as any).user);
  return res.status(201).json({ success: true, data: serialize(project) });
};

export const findAll = async (req: Request, res: Response) => {
  const query = listProjectsQuerySchema.parse(req.query);
  const result = await projectService.list(query);
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findOne = async (req: Request<ProjectParams>, res: Response) => {
  const project = await projectService.getById(req.params.id);
  return res.status(200).json({ success: true, data: serialize(project) });
};

export const update = async (req: Request<ProjectParams>, res: Response) => {
  const data = updateProjectSchema.parse(req.body);
  const project = await projectService.update(req.params.id, data, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(project) });
};

export const cancel = async (req: Request<ProjectParams>, res: Response) => {
  const project = await projectService.cancel(req.params.id, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(project) });
};

export const getParcel = async (req: Request<ProjectParcelParams>, res: Response) => {
  const parcel = await projectService.getParcel(req.params.id, req.params.parcelId, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(parcel) });
};

export const getProjectParcels = async (req: Request<ProjectParcelsParams>, res: Response) => {
  const parcels = await projectService.getProjectParcels(req.params.projectId, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(parcels) });
};

export const cancelParcel = async (req: Request<ProjectParcelParams>, res: Response) => {
  const project = await projectService.cancelParcel(req.params.id, req.params.parcelId, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(project) });
};