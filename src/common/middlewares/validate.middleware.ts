import type { Request, Response, NextFunction } from "express";
import type { ZodType } from "zod";

export const validate = (schema: ZodType, source: "body" | "params" | "query" = "body") =>
  (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(source === "params" ? req.params : source === "query" ? req.query : req.body);

    if (!result.success) {
        return res.status(400).json({
            success: false,
            message: "validation failed",
            errors: result.error.issues.map((issue) => ({
                field: issue.path.join("."),
                message: issue.message,
            }))
        })
    }

    if (source === "body") req.body = result.data;
    if (source === "query") Object.defineProperty(req, "query", { configurable: true, enumerable: true, writable: true, value: result.data });

    next();
};

