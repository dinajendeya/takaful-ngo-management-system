import type { Request, Response } from "express";
import { serialize } from "../../../common/utils/serializer.js";
import * as familyService from "./family.service.js";
import { listFamiliesQuerySchema } from "./family.schema.js";

type FamilyParams = { id: string };
export const create = async (req: Request, res: Response) => res.status(201).json({ success: true, data: serialize(await familyService.createFamily(req.body, req.user!)) });
export const list = async (req: Request, res: Response) => {
  const query = listFamiliesQuerySchema.parse(req.query);
  return res.status(200).json({ success: true, ...serialize(await familyService.getFamilies(query, req.user!)) });
};
export const get = async (req: Request<FamilyParams>, res: Response) => res.status(200).json({ success: true, data: serialize(await familyService.getFamilyById(req.params.id, req.user!)) });
export const update = async (req: Request<FamilyParams>, res: Response) => res.status(200).json({ success: true, data: serialize(await familyService.updateFamily(req.params.id, req.body, req.user!)) });
export const verify = async (req: Request<FamilyParams>, res: Response) => res.status(200).json({ success: true, data: serialize(await familyService.verifyFamily(req.params.id, req.user!.sub, req.user!)) });
export const reject = async (req: Request<FamilyParams>, res: Response) => res.status(200).json({ success: true, data: serialize(await familyService.rejectFamily(req.params.id, req.user!.sub, req.user!)) });
export const remove = async (req: Request<FamilyParams>, res: Response) => res.status(200).json({ success: true, data: serialize(await familyService.softDeleteFamily(req.params.id, req.user!)) });