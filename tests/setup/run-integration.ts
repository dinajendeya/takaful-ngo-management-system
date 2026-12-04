import "dotenv/config";
import { spawnSync } from "node:child_process";
import { validateTestDatabaseUrl } from "./test-database-url.js";

const databaseUrl = validateTestDatabaseUrl(process.env.DATABASE_URL_TEST);
const env = { ...process.env, DATABASE_URL: databaseUrl };
const npmCommand = process.platform === "win32" ? "npm.cmd" : "npm";

const runNpm = (args: string[]) => {
  const command = process.platform === "win32"
    ? spawnSync(process.env.ComSpec ?? "cmd.exe", ["/d", "/s", "/c", `${npmCommand} ${args.join(" ")}`], {
      env,
      stdio: "inherit",
    })
    : spawnSync(npmCommand, args, { env, stdio: "inherit" });

  if (command.error) throw command.error;
  if (command.status !== 0) process.exit(command.status ?? 1);
};

runNpm(["exec", "--", "prisma", "migrate", "deploy"]);
runNpm(["exec", "--", "vitest", "run", "--config", "vitest.integration.config.ts"]);
