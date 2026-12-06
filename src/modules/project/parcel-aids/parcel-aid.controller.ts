import type { Request, Response } from "express";
import { serialize } from "../../../common/utils/serializer.js";
import type { ProjectParcelParams, ProjectParcelsParams } from "./parcel-aid.types.js";
import * as parcelAidService from "./parcel-aid.service.js";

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

