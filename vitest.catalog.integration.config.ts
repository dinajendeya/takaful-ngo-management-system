import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@generated": resolve(process.cwd(), "src/generated/prisma"),
    },
  },
  test: {
    include: ["tests/modules/catalog/**/*.integration.test.ts"],
    setupFiles: ["tests/modules/catalog/catalog-integration.setup.ts"],
    environment: "node",
    fileParallelism: false,
    isolate: true,
    maxWorkers: 1,
    testTimeout: 15_000,
    hookTimeout: 30_000,
  },
});
