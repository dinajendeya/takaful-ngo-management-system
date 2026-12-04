import { describe, expect, it } from "vitest";
import { validateTestDatabaseUrl } from "./test-database-url.js";

describe("validateTestDatabaseUrl", () => {
  it("accepts a PostgreSQL database whose name ends with _test", () => {
    expect(validateTestDatabaseUrl("postgresql://localhost:5432/takaful_test"))
      .toBe("postgresql://localhost:5432/takaful_test");
  });

  it.each([
    undefined,
    "",
    "postgresql://localhost:5432/production",
    "https://localhost:5432/takaful_test",
    "not-a-database-url",
  ])("rejects unsafe test database configuration: %s", (databaseUrl) => {
    expect(() => validateTestDatabaseUrl(databaseUrl)).toThrow();
  });
});
