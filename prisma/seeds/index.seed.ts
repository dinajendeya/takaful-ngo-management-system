import { prisma } from "../../src/lib/prisma.js";
import { seedBranches } from "./branch.seed.js";
import { seedUsers } from "./user.seed.js";
import { seedFamilies } from "./family.seed.js";
import { seedCatalog } from "./catalog.seed.js";
import { seedParcels } from "./parcel.seed.js";
import { seedProjects } from "./project.seed.js";
import { seedInventory } from "./inventory.seed.js";
import { seedSalaries } from "./salary.seed.js";
import { seedFinancial } from "./financial.seed.js";
import { seedVolunteers } from "./volunteer.seed.js";
import { seedDonations } from "./donation.seed.js";
import { seedDistributions } from "./distribution.seed.js";

async function main() {
  console.log("🌱 Starting database seed...");
  await seedBranches(prisma);
  await seedUsers(prisma);
  await seedSalaries(prisma);
  await seedFamilies(prisma);
  await seedCatalog(prisma);
  await seedParcels(prisma);
  await seedProjects(prisma);
  await seedInventory(prisma);
  await seedFinancial(prisma);
  await seedVolunteers(prisma);
  await seedDonations(prisma);
  await seedDistributions(prisma);
  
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