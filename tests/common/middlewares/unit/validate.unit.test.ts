import type { NextFunction, Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { validate } from "../../../../src/common/middlewares/validate.middleware.js";
import { idSchema } from "../../../../src/common/schemas/common.schema.js";
import { paginationSchema } from "../../../../src/common/schemas/pagination.schema.js";

const createMocks = (request: Partial<Request>) => {
  const next = vi.fn() as NextFunction;
  const req = request as Request;
  const json = vi.fn();
  const res = {
    status: vi.fn().mockReturnThis(),
    json,
  } as unknown as Response;
  return { req, res, next, json };
};

describe("validate middleware", () => {
  it("validates and mutates a valid body", () => {
    const schema = z.object({
      name: z.string().trim().min(1),
      age: z.number().int().positive(),
    });
    const { req, res, next } = createMocks({ body: { name: "  Ada  ", age: 30 } });

    validate(schema)(req, res, next);

    expect(req.body).toEqual({ name: "Ada", age: 30 });
    expect(next).toHaveBeenCalledOnce();
  });

  it("returns the exact validation error shape for invalid bodies", () => {
    const schema = z.object({ name: z.string().min(1), age: z.number().int().positive() });
    const { req, res, next, json } = createMocks({ body: { name: "", age: -1 } });

    validate(schema)(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith({
      success: false,
      message: "validation failed",
      errors: expect.arrayContaining([
        expect.objectContaining({ field: expect.any(String), message: expect.any(String) }),
      ]),
    });
    expect(next).not.toHaveBeenCalled();
  });

  it("coerces query page and limit values", () => {
    const { req, res, next } = createMocks({ query: { page: "3", limit: "15" } });

    validate(paginationSchema, "query")(req, res, next);

    expect(req.query).toEqual({ page: 3, limit: 15 });
    expect(next).toHaveBeenCalledOnce();
  });

  it("rejects invalid params", () => {
    const paramsSchema = z.object({ id: idSchema });
    const { req, res, next, json } = createMocks({ params: { id: "abc" } });

    validate(paramsSchema, "params")(req, res, next);

    expect(res.status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        message: "validation failed",
        errors: expect.arrayContaining([
          expect.objectContaining({ field: "id", message: expect.any(String) }),
        ]),
      }),
    );
    expect(next).not.toHaveBeenCalled();
  });
});