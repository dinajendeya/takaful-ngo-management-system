import type { NextFunction, Request, Response } from "express";
import { createHash } from "node:crypto";
import { redis } from "../../config/redis.js";
import { AppError } from "../utils/AppError.js";

type RateLimitOptions = {
  keyPrefix: string;
  limit: number;
  windowSeconds: number;
  accountFromBody?: boolean;
};

const memoryCounters = new Map<string, { count: number; expiresAt: number }>();

const getClientIp = (req: Request) => {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string") return forwarded.split(",")[0]?.trim() || "unknown";
  return req.ip || req.socket.remoteAddress || "unknown";
};

const checkMemoryCounter = (key: string, limit: number, windowSeconds: number) => {
  const now = Date.now();
  const current = memoryCounters.get(key);
  if (!current || current.expiresAt <= now) {
    memoryCounters.set(key, { count: 1, expiresAt: now + windowSeconds * 1000 });
    return true;
  }
  if (current.count >= limit) return false;
  current.count += 1;
  return true;
};

export const rateLimit = (options: RateLimitOptions) =>
  async (req: Request, _res: Response, next: NextFunction) => {
    const ip = getClientIp(req);
    const keys = [`${options.keyPrefix}:ip:${createHash("sha256").update(ip).digest("hex")}`];

    if (options.accountFromBody && typeof req.body?.email === "string") {
      const email = req.body.email.trim().toLowerCase();
      keys.push(`${options.keyPrefix}:email:${createHash("sha256").update(email).digest("hex")}`);
    }

    try {
      if (redis.isReady) {
        for (const key of keys) {
          const count = await redis.incr(key);
          if (count === 1) await redis.expire(key, options.windowSeconds);
          if (count > options.limit) {
            return next(new AppError("Too many requests", 429));
          }
        }
        return next();
      }

      if (!keys.every((key) => checkMemoryCounter(key, options.limit, options.windowSeconds))) {
        return next(new AppError("Too many requests", 429));
      }
      return next();
    } catch {
      if (!keys.every((key) => checkMemoryCounter(key, options.limit, options.windowSeconds))) {
        return next(new AppError("Too many requests", 429));
      }
      return next();
    }
  };
