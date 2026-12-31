import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import { authAs } from "../../catalog-test-helpers.js";
import { UserRole } from "../../../../../src/generated/prisma/enums.js";

describe("category creation", () => {
  it("does not expose a category creation endpoint", async () => {
    const response = await request(app)
      .post("/api/categories")
      .set("Authorization", await authAs(UserRole.ADMIN))
      .send({ name: "FOOD", description: "Food supplies" })
      .expect(404);

    expect(response.body.success).toBe(false);
  });
});
