import type { Request, Response } from "express";
import { serialize } from "../../../common/utils/serializer.js";
import { AppError } from "../../../common/utils/AppError.js";
import * as userService from "./user.service.js";
import type { ListUsersQuery } from "./user.types.js";

type UserParams = { id: string };

export const list = async (req: Request, res: Response) => {
  const query = req.query as unknown as ListUsersQuery;
  const result = await userService.getUsers(query, req.user!);
  return res.status(200).json({ success: true, ...serialize(result) });
};

export const get = async (req: Request<UserParams>, res: Response) =>
  res.status(200).json({
    success: true,
    data: serialize(await userService.getManagedUserById(req.params.id, req.user!)),
  });

export const create = async (req: Request, res: Response) =>
  res.status(201).json({ success: true, data: serialize(await userService.createUser(req.body, req.user!)) });

export const update = async (req: Request<UserParams>, res: Response) =>
  res.status(200).json({ success: true, data: serialize(await userService.updateUser(req.params.id, req.body, req.user!)) });

export const activate = async (req: Request<UserParams>, res: Response) =>
  res.status(200).json({ success: true, data: serialize(await userService.activateUser(req.params.id, req.user!)) });

export const deactivate = async (req: Request<UserParams>, res: Response) =>
  res.status(200).json({ success: true, data: serialize(await userService.deactivateUser(req.params.id, req.user!)) });

export const updateAvatar = async (req: Request<UserParams>, res: Response) => {
  if (!req.file) throw new AppError("Avatar image is required", 400);
  return res.status(200).json({
    success: true,
    data: serialize(await userService.updateAvatar(req.user!.sub, req.file.path, req.user!)),
  });
};