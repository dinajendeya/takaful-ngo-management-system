import type { Request, Response } from "express";
import { serialize } from "../../common/utils/serializer.js";
import * as volunteerService from "./volunteer.service.js";
import type {
  ApplyVolunteerDto,
  AssignVolunteerDto,
  CancelVolunteerDto,
  ListVolunteersQuery,
  PayStipendDto,
  ReviewVolunteerDto,
} from "./volunteer.types.js";

type VolunteerParams = { id: string };

export const apply = async (req: Request, res: Response) => {
  const volunteer = await volunteerService.apply(req.body as ApplyVolunteerDto);
  return res.status(201).json({ success: true, data: serialize(volunteer) });
};

export const review = async (req: Request<VolunteerParams>, res: Response) => {
  const volunteer = await volunteerService.review(
    req.params.id,
    req.body as ReviewVolunteerDto,
    req.user!,
  );
  return res.status(200).json({ success: true, data: serialize(volunteer) });
};

export const cancel = async (req: Request<VolunteerParams>, res: Response) => {
  const volunteer = await volunteerService.cancel(
    req.params.id,
    req.body as CancelVolunteerDto,
  );
  return res.status(200).json({ success: true, data: serialize(volunteer) });
};

export const assign = async (req: Request<VolunteerParams>, res: Response) => {
  const assignment = await volunteerService.assign(
    req.params.id,
    req.body as AssignVolunteerDto,
    req.user!,
  );
  return res.status(201).json({ success: true, data: serialize(assignment) });
};

export const payStipend = async (req: Request<VolunteerParams>, res: Response) => {
  const expense = await volunteerService.payStipend(
    req.params.id,
    req.body as PayStipendDto,
    req.user!,
  );
  return res.status(201).json({ success: true, data: serialize(expense) });
};

export const list = async (req: Request, res: Response) => {
  const result = await volunteerService.list(req.user!, req.query as unknown as ListVolunteersQuery);
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const getById = async (req: Request<VolunteerParams>, res: Response) => {
  const volunteer = await volunteerService.getById(req.params.id, req.user!);
  return res.status(200).json({ success: true, data: serialize(volunteer) });
};
