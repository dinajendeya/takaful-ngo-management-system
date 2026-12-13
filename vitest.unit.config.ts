import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@generated": resolve(process.cwd(), "src/generated/prisma"),
    },
  },
  test: {
    include: ["tests/**/*.unit.test.ts"],
    environment: "node",
  },
});
