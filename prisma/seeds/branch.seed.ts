import { PrismaClient } from "../../src/generated/prisma/client.js";
import { GazaGovernorate } from "../../src/generated/prisma/enums.js";

export async function seedBranches(prisma: PrismaClient) {
  console.log("  -> Seeding Branches...");

  const branches = [
    {
      name: "North Gaza Hub",
      governorate: GazaGovernorate.NORTH_GAZA,
      address: "Jabalia Camp, Main Street",
      phone: "+970 59 111 2233",
      isActive: false,
    },
    {
      name: "Gaza City Center",
      governorate: GazaGovernorate.GAZA,
      address: "Omar Al-Mukhtar Street, Rimal",
      phone: "+970 59 222 3344",
      isActive: false,
    },
    {
      name: "Deir al-Balah Branch",
      governorate: GazaGovernorate.DEIR_AL_BALAH,
      address: "Al-Khader Street, Near Al-Aqsa Hospital",
      phone: "+970 59 333 4455",
      isActive: true,
    },
    {
      name: "Khan Younis Branch",
      governorate: GazaGovernorate.KHAN_YOUNIS,
      address: "Al-Bahr Street, Near Nasser Hospital",
      phone: "+970 59 444 5566",
      isActive: true,
    },
    {
      name: "Rafah Main Branch",
      governorate: GazaGovernorate.RAFAH,
      address: "Tel al-Sultan, Near Kuwaiti Hospital",
      phone: "+970 59 555 6677",
      isActive: true,
    },
  ];

  for (const branch of branches) {
    await prisma.branch.upsert({
      where: { name: branch.name },
      update: {
        address: branch.address,
        phone: branch.phone,
        isActive: branch.isActive,
      },
      create: branch,
    });
  }

  console.log("  ✅ Branches seeded.");
}