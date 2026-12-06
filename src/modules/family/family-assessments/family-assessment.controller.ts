import type { Request, Response } from "express";
import { serialize } from "../../../common/utils/serializer.js";
import * as assessmentService from "./family-assessment.service.js";
import type { CreateAssessmentDto, UpdateAssessmentDto } from "./family-assessment.types.js";

type FamilyParams = { familyId: string };
export const create = async (req: Request<FamilyParams>, res: Response) => res.status(201).json({ success: true, data: serialize(await assessmentService.createAssessment(req.params.familyId, req.body as CreateAssessmentDto, req.user!)) });
export const get = async (req: Request<FamilyParams>, res: Response) => res.status(200).json({ success: true, data: serialize(await assessmentService.getAssessment(req.params.familyId, req.user!)) });
export const update = async (req: Request<FamilyParams>, res: Response) => res.status(200).json({ success: true, data: serialize(await assessmentService.updateAssessment(req.params.familyId, req.body as UpdateAssessmentDto, req.user!)) });
