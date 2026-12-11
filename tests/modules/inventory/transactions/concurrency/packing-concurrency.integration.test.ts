import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import { UserRole } from "../../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { createTestBranch } from "../../../../builders/branch.builder.js";
import { createTestInventory, createTestInventoryItem } from "../../../../builders/inventory.builder.js";
import { createTestCategory, createTestItem } from "../../../../builders/item.builder.js";
import { createTestParcelTemplate } from "../../../../builders/parcel.builder.js";
import { createTestAccessToken, createTestUser } from "../../../../builders/user.builder.js";

const isHttpResponse = (
  value: unknown,
): value is { status: number; body: { success?: unknown; message?: unknown } } =>
  typeof value === "object"
  && value !== null
  && "status" in value
  && typeof value.status === "number"
  && "body" in value
  && typeof value.body === "object"
  && value.body !== null;

describe("parcel packing concurrency", () => {
  it("does not allow simultaneous requests to consume more than the available stock", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const branch = await createTestBranch();
    const inventory = await createTestInventory(branch.id, admin.id);
    const category = await createTestCategory();
    const item = await createTestItem(category.id);
    const parcelTemplate = await createTestParcelTemplate(admin.id, {
      items: [{ itemId: item.id, quantity: 1 }],
    });
    await createTestInventoryItem(inventory.id, item.id, 100);

    const token = `Bearer ${createTestAccessToken(admin)}`;
    const results = await Promise.allSettled(
      Array.from({ length: 2 }, () =>
        request(app)
          .post("/api/inventory-transactions/packing")
          .set("Authorization", token)
          .send({
            inventoryId: inventory.id.toString(),
            parcelTemplateId: parcelTemplate.id.toString(),
            quantityToPack: 60,
          })
          .then((response) => response.status === 201 ? response : Promise.reject(response)),
      ),
    );

    const successes = results.filter((result) => result.status === "fulfilled");
    const failures = results.filter(
      (result): result is PromiseRejectedResult => result.status === "rejected",
    );
    expect(successes).toHaveLength(1);
    expect(failures).toHaveLength(1);

    const failedResponse = failures[0]?.reason;
    expect(isHttpResponse(failedResponse)).toBe(true);
    if (!isHttpResponse(failedResponse)) return;
    expect(failedResponse.status).toBe(400);
    expect(failedResponse.body).toEqual({
      success: false,
      message: `Insufficient loose stock for item ${item.name}`,
    });

    const [itemStock, parcelStock] = await Promise.all([
      prisma.inventoryItem.findUniqueOrThrow({
        where: { inventoryId_itemId: { inventoryId: inventory.id, itemId: item.id } },
      }),
      prisma.inventoryParcel.findUniqueOrThrow({
        where: {
          inventoryId_parcelTemplateId: {
            inventoryId: inventory.id,
            parcelTemplateId: parcelTemplate.id,
          },
        },
      }),
    ]);
    expect(Number(itemStock.quantity)).toBe(40);
    expect(parcelStock.quantity).toBe(60);
  }, 30_000);
});
