import type { Request, Response } from "express";
import { serialize } from "../../../common/utils/serializer.js";
import type {
  CreateParcelAidDto,
  ProjectParcelAidParams,
  ProjectParcelParams,
  ProjectParcelsParams,
  UpdateParcelAidDto,
} from "./parcel-aid.types.js";
import * as parcelAidService from "./parcel-aid.service.js";

type ProjectParams = { projectId: string };

export const create = async (
  req: Request<ProjectParams, unknown, CreateParcelAidDto>,
  res: Response,
) => {
  const aid = await parcelAidService.create(req.params.projectId, req.body, (req as any).user);
  return res.status(201).json({ success: true, data: serialize(aid) });
};

export const listByProject = async (req: Request<ProjectParams>, res: Response) => {
  const aids = await parcelAidService.listByProject(req.params.projectId, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(aids) });
};

export const findAid = async (req: Request<ProjectParcelAidParams>, res: Response) => {
  const aid = await parcelAidService.getAidById(
    req.params.projectId,
    req.params.aidId,
    (req as any).user,
  );
  return res.status(200).json({ success: true, data: serialize(aid) });
};

export const update = async (
  req: Request<ProjectParcelAidParams, unknown, UpdateParcelAidDto>,
  res: Response,
) => {
  const aid = await parcelAidService.update(
    req.params.projectId,
    req.params.aidId,
    req.body,
    (req as any).user,
  );
  return res.status(200).json({ success: true, data: serialize(aid) });
};

export const cancelAid = async (req: Request<ProjectParcelAidParams>, res: Response) => {
  const aid = await parcelAidService.cancelAid(
    req.params.projectId,
    req.params.aidId,
    (req as any).user,
  );
  return res.status(200).json({ success: true, data: serialize(aid) });
};

export const findOne = async (req: Request<ProjectParcelParams>, res: Response) => {
  const parcel = await parcelAidService.getParcel(
    req.params.projectId,
    req.params.parcelTemplateId,
    (req as any).user,
  );
  return res.status(200).json({ success: true, data: serialize(parcel) });
};

export const findAll = async (req: Request<ProjectParcelsParams>, res: Response) => {
  const parcels = await parcelAidService.getProjectParcels(req.params.projectId, (req as any).user);
  return res.status(200).json({ success: true, data: serialize(parcels) });
};

export const cancel = async (req: Request<ProjectParcelParams>, res: Response) => {
  const project = await parcelAidService.cancelParcel(
    req.params.projectId,
    req.params.parcelTemplateId,
    (req as any).user,
  );
  return res.status(200).json({ success: true, data: serialize(project) });
};

