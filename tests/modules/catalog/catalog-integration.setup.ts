import "dotenv/config";
import { afterAll, beforeAll, beforeEach } from "vitest";
import { validateTestDatabaseUrl } from "../../setup/test-database-url.js";

process.env.DATABASE_URL = validateTestDatabaseUrl(process.env.DATABASE_URL_TEST);
process.env.JWT_SECRET ??= "catalog-integration-test-secret";

const { prisma } = await import("../../../src/lib/prisma.js");

const truncateTestDatabase = async () => {
  await prisma.$executeRawUnsafe(`
    DO $$
    DECLARE
      tables_to_truncate TEXT;
    BEGIN
      SELECT string_agg(format('%I.%I', schemaname, tablename), ', ')
      INTO tables_to_truncate
      FROM pg_tables
      WHERE schemaname = 'public'
        AND tablename <> '_prisma_migrations';

      IF tables_to_truncate IS NOT NULL THEN
        EXECUTE 'TRUNCATE TABLE ' || tables_to_truncate || ' CASCADE';
      END IF;
    END $$;
  `);
};

beforeAll(async () => {
  await prisma.$connect();
});

beforeEach(truncateTestDatabase);

afterAll(async () => {
  try {
    await truncateTestDatabase();
  } finally {
    await prisma.$disconnect();
  }
});
