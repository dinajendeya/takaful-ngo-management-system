import type { Request, Response } from "express";
import { FamilyRequestStatus } from "../../../generated/prisma/enums.js";
import { serialize } from "../../../common/utils/serializer.js";
import * as familyRequestService from "./family-request.service.js";
import { listFamilyRequestsQuerySchema } from "./family-request.schema.js";

type RequestParams = { id: string };
const parseListQuery = (req: Request) => listFamilyRequestsQuerySchema.parse(req.query);
export const create = async (req: Request, res: Response) => {
  return res.status(201).json({ success: true, data: serialize(await familyRequestService.createUpdateRequest(req.body, req.user!)) });
};
export const my = async (req: Request, res: Response) => res.status(200).json({ success: true, ...serialize(await familyRequestService.listMyRequests(req.user!, parseListQuery(req))) });
export const pending = async (req: Request, res: Response) => res.status(200).json({ success: true, ...serialize(await familyRequestService.listRequests(req.user!, FamilyRequestStatus.PENDING, parseListQuery(req))) });
export const get = async (req: Request<RequestParams>, res: Response) => {
  const request = await familyRequestService.getRequestById(req.params.id, req.user!);
  return res.status(200).json({ success: true, data: serialize(request) });
};
export const cancel = async (req: Request<RequestParams>, res: Response) => {
  return res.status(200).json({ success: true, data: serialize(await familyRequestService.cancelRequest(req.params.id, req.user!, req.body)) });
};
export const approve = async (req: Request<RequestParams>, res: Response) => res.status(200).json({ success: true, data: serialize(await familyRequestService.approveRequest(req.params.id, req.user!.sub)) });
export const reject = async (req: Request<RequestParams>, res: Response) => res.status(200).json({ success: true, data: serialize(await familyRequestService.rejectRequest(req.params.id, req.user!.sub, req.body)) });