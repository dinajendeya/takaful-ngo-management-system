import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../../../../src/app.js";
import { UserRole } from "../../../../../src/generated/prisma/enums.js";
import { prisma } from "../../../../../src/lib/prisma.js";
import { createTestBranch } from "../../../../builders/branch.builder.js";
import { createTestInventory, createTestInventoryItem } from "../../../../builders/inventory.builder.js";
import { createTestCategory, createTestItem } from "../../../../builders/item.builder.js";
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

describe("inventory transaction concurrency", () => {
  it("allows only one of two concurrent transfers that exceed the available source stock", async () => {
    const admin = await createTestUser({ role: UserRole.ADMIN });
    const branch = await createTestBranch();
    const source = await createTestInventory(branch.id, admin.id);
    const destination = await createTestInventory(branch.id, admin.id);
    const category = await createTestCategory();
    const item = await createTestItem(category.id);
    await createTestInventoryItem(source.id, item.id, 10);
    const token = `Bearer ${createTestAccessToken(admin)}`;

    const results = await Promise.allSettled(
      Array.from({ length: 2 }, () =>
        request(app)
          .post("/api/inventory-transactions/transfer")
          .set("Authorization", token)
          .send({
            sourceInventoryId: source.id.toString(),
            destinationInventoryId: destination.id.toString(),
            items: [{ itemId: item.id.toString(), quantity: 8 }],
            parcels: [],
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
      message: `Insufficient stock for item ID ${item.id}`,
    });

    const [sourceStock, destinationStock, transactionCount] = await Promise.all([
      prisma.inventoryItem.findUniqueOrThrow({
        where: { inventoryId_itemId: { inventoryId: source.id, itemId: item.id } },
      }),
      prisma.inventoryItem.findUniqueOrThrow({
        where: { inventoryId_itemId: { inventoryId: destination.id, itemId: item.id } },
      }),
      prisma.inventoryTransaction.count(),
    ]);
    expect(Number(sourceStock.quantity)).toBe(2);
    expect(Number(destinationStock.quantity)).toBe(8);
    expect(transactionCount).toBe(1);
  }, 30_000);
});
