import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import { AuditAction, AuditEntityType } from "../../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { createTestDonor, createTestDonorAccessToken } from "../../../../builders/donor.builder.js";

describe("donor profile updates", () => {
  it("updates the donor profile and records before-and-after values", async () => {
    const donor = await createTestDonor({ name: "Original donor name" });
    const response = await request(app)
      .patch("/api/donors/me")
      .set("Authorization", `Bearer ${createTestDonorAccessToken(donor)}`)
      .send({ name: "Updated donor name", phone: "0512345678" })
      .expect(200);

    expect(response.body.data.name).toBe("Updated donor name");
    const updatedDonor = await prisma.donor.findUniqueOrThrow({ where: { id: donor.id } });
    expect(updatedDonor).toMatchObject({
      name: "Updated donor name",
      phone: "0512345678",
    });

    const audit = await prisma.auditLog.findFirstOrThrow({
      where: {
        action: AuditAction.UPDATE,
        entityType: AuditEntityType.DONOR,
        entityId: donor.id,
      },
    });
    expect(audit.oldValues).toMatchObject({ name: "Original donor name" });
    expect(audit.newValues).toMatchObject({ name: "Updated donor name" });
  });
});
