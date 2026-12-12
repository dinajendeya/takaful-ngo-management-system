import type { Request, Response } from "express";
import { serialize } from "../../common/utils/serializer.js";
import * as auditService from "./audit.service.js";
import type { ListAuditsQuery } from "./audit.types.js";

export const findAll = async (req: Request, res: Response) => {
  const query = req.query as unknown as ListAuditsQuery;
  const result = await auditService.list(query, req.user!);
  return res.status(200).json({ success: true, ...serialize(result) });
};
