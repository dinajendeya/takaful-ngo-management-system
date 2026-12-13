import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../src/app.js";
import {
  AuditAction,
  AuditEntityType,
  CategoryType,
  ParcelTemplateStatus,
  UserRole,
} from "../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../src/lib/prisma.js";
import { createTestCategory, createTestItem } from "../../../builders/item.builder.js";
import { createTestAccessToken, createTestUser } from "../../../builders/user.builder.js";
import { createTestParcelTemplate } from "../../../builders/parcel.builder.js";

const clearParcelTestData = async () => {
  await prisma.$transaction([
    prisma.auditLog.deleteMany(),
    prisma.parcelItem.deleteMany(),
    prisma.parcelTemplate.deleteMany(),
    prisma.item.deleteMany(),
    prisma.category.deleteMany(),
    prisma.user.deleteMany(),
  ]);
};

beforeAll(async () => {
  await prisma.$connect();
});
beforeEach(clearParcelTestData);
afterAll(clearParcelTestData);

describe("parcel template archive", () => {
  it("archives a template and records only the status transition", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const category = await createTestCategory({ name: CategoryType.FOOD });
    const item = await createTestItem(category.id);
    const template = await createTestParcelTemplate(admin.id, {
      name: "Template To Archive",
      status: ParcelTemplateStatus.ACTIVE,
      items: [{ itemId: item.id, quantity: 1 }],
    });

    const response = await request(app)
      .delete(`/api/templates/${template.id}`)
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .expect(204);
    expect(response.text).toBe("");

    const archived = await prisma.parcelTemplate.findUnique({
      where: { id: template.id },
    });
    expect(archived?.status).toBe(ParcelTemplateStatus.ARCHIVED);

    const audit = await prisma.auditLog.findFirst({
      where: {
        action: AuditAction.ARCHIVE,
        entityType: AuditEntityType.PARCEL,
        entityId: template.id,
      },
    });
    expect(audit).not.toBeNull();
    expect(audit?.oldValues).toEqual({ status: ParcelTemplateStatus.ACTIVE });
    expect(audit?.newValues).toEqual({ status: ParcelTemplateStatus.ARCHIVED });
  });

  it("returns 404 when archiving a template that does not exist", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const response = await request(app)
      .delete("/api/templates/9223372036854775807")
      .set("Authorization", `Bearer ${createTestAccessToken(admin)}`)
      .expect(404);

    expect(response.body).toEqual({
      success: false,
      message: "Parcel template not found",
    });
    expect(await prisma.auditLog.count({
      where: { action: AuditAction.ARCHIVE, entityType: AuditEntityType.PARCEL },
    })).toBe(0);
  });
});
