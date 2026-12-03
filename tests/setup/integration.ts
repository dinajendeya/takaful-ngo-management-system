import { afterAll, beforeAll, beforeEach } from "vitest";
import { validateTestDatabaseUrl } from "./test-database-url.js";

process.env.DATABASE_URL = validateTestDatabaseUrl(process.env.DATABASE_URL_TEST);
process.env.JWT_SECRET ??= "integration-test-secret";

const { prisma } = await import("../../src/lib/prisma.js");

const clearTestDatabase = async () => {
  await prisma.$executeRawUnsafe(`
    TRUNCATE TABLE
      "audit_logs",
      "financial_transactions",
      "project_expenses",
      "project_funds",
      "projects",
      "financial_accounts",
      "users"
    RESTART IDENTITY CASCADE
  `);
};

beforeAll(async () => {
  await prisma.$connect();
});

beforeEach(clearTestDatabase);

afterAll(async () => {
  try {
    await clearTestDatabase();
  } finally {
    await prisma.$disconnect();
  }
});
