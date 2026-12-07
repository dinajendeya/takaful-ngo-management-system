import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { validate } from "../../../../src/common/middlewares/validate.middleware.js";
import { idParamsSchema } from "../../../../src/common/schemas/common.schema.js";
import { paginationSchema } from "../../../../src/common/schemas/pagination.schema.js";

const dataSchema = z.object({
  name: z.string().trim().min(1),
  count: z.number().int().positive(),
});
const searchSchema = z.object({
  page: z.coerce.number().int().positive(),
}).extend(paginationSchema.shape);

const app = express();
app.use(express.json());
app.post("/data", validate(dataSchema), (req, res) => {
  res.status(200).json({ success: true, data: req.body });
});
app.get("/search", validate(searchSchema, "query"), (req, res) => {
  res.status(200).json({ success: true, query: req.query });
});
app.get("/filter/:id", validate(idParamsSchema, "params"), (req, res) => {
  res.status(200).json({ success: true, id: req.params.id });
});

describe("validate middleware integration", () => {
  it("returns parsed body data for valid input", async () => {
    const response = await request(app)
      .post("/data")
      .send({ name: "  food  ", count: 2 })
      .expect(200);

    expect(response.body).toEqual({
      success: true,
      data: { name: "food", count: 2 },
    });
  });

  it("returns exact validation errors for invalid body input", async () => {
    const response = await request(app)
      .post("/data")
      .send({ name: "", count: 0 })
      .expect(400);

    expect(response.body).toEqual({
      success: false,
      message: "validation failed",
      errors: expect.arrayContaining([
        expect.objectContaining({ field: expect.any(String), message: expect.any(String) }),
      ]),
    });
  });

  it("rejects an invalid query value", async () => {
    const response = await request(app)
      .get("/search")
      .query({ page: "abc", limit: "20" })
      .expect(400);

    expect(response.body).toEqual({
      success: false,
      message: "validation failed",
      errors: expect.arrayContaining([
        expect.objectContaining({ field: "page", message: expect.any(String) }),
      ]),
    });
  });

  it("rejects an invalid params ID", async () => {
    const response = await request(app)
      .get("/filter/abc")
      .expect(400);

    expect(response.body).toEqual({
      success: false,
      message: "validation failed",
      errors: expect.arrayContaining([
        expect.objectContaining({ field: "id", message: expect.any(String) }),
      ]),
    });
  });
});
