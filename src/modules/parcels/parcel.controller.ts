import type { Request, Response } from "express";
import * as templateService from "./parcel.service.js";
import { serialize } from "../../common/utils/serializer.js";
import { createTemplateSchema, listParcelTemplatesQuerySchema, updateTemplateSchema } from "./parcel.schema.js";

type TemplateParams = { id: string };

export const create = async (req: Request, res: Response) => {
  const data = createTemplateSchema.parse(req.body);
  const template = await templateService.create(data, req.user!);
  return res.status(201).json({ success: true, data: serialize(template) });
};

export const findAll = async (req: Request, res: Response) => {
  const query = listParcelTemplatesQuerySchema.parse(req.query);
  const result = await templateService.list(query);
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const findOne = async (req: Request<TemplateParams>, res: Response) => {
  const template = await templateService.getById(req.params.id);
  return res.status(200).json({ success: true, data: serialize(template) });
};

export const update = async (req: Request<TemplateParams>, res: Response) => {
  const data = updateTemplateSchema.parse(req.body);
  const template = await templateService.update(req.params.id, data, req.user!);
  return res.status(200).json({ success: true, data: serialize(template) });
};

export const archive = async (req: Request<TemplateParams>, res: Response) => {
  await templateService.archive(req.params.id, req.user!);
  return res.status(204).send();
};