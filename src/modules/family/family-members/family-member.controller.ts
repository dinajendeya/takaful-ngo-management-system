import type { Request, Response } from "express";
import { serialize } from "../../../common/utils/serializer.js";
import * as familyMemberService from "./family-member.service.js";
import { listFamilyMembersQuerySchema } from "./family-member.schema.js";

type MemberParams = { familyId: string; memberId: string };
export const create = async (req: Request<{ familyId: string }>, res: Response) => res.status(201).json({ success: true, data: serialize(await familyMemberService.createFamilyMember(req.params.familyId, req.user!, req.body)) });
export const list = async (req: Request<{ familyId: string }>, res: Response) => {
  const query = listFamilyMembersQuerySchema.parse(req.query);
  const result = await familyMemberService.getFamilyMembers(req.params.familyId, req.user!, query);
  return res.status(200).json({ success: true, ...serialize(result) });
};
export const get = async (req: Request<MemberParams>, res: Response) => res.status(200).json({ success: true, data: serialize(await familyMemberService.getFamilyMember(req.params.familyId, req.params.memberId, req.user!)) });
export const update = async (req: Request<MemberParams>, res: Response) => res.status(200).json({ success: true, data: serialize(await familyMemberService.updateFamilyMemberDirect(req.params.familyId, req.params.memberId, req.body, req.user!)) });
export const remove = async (req: Request<MemberParams>, res: Response) => res.status(200).json({ success: true, data: serialize(await familyMemberService.deleteFamilyMemberDirect(req.params.familyId, req.params.memberId, req.user!)) });