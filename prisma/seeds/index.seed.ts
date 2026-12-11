import { prisma } from "../../src/lib/prisma.js";
import { seedBranches } from "./branch.seed.js";
import { seedUsers } from "./user.seed.js";
import { seedSalaries } from "./salary.seed.js";

async function main() {
  console.log("🌱 Starting database seed...");
  await seedBranches(prisma)
  await seedUsers();
  await seedSalaries(prisma);
  
  console.log("✅ Seeding completed successfully.");
}

main()
  .catch((e) => {
    console.error("❌ Seeding failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });