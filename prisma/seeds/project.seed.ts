import type { PrismaClient } from "../../src/generated/prisma/client.js";
import { Prisma } from "../../src/generated/prisma/client.js";
import {
  AuditAction,
  AuditEntityType,
  PrincipalType,
  ProjectMonetaryAidStatus,
  ProjectParcelStatus,
  ProjectStatus,
  UserRole,
} from "../../src/generated/prisma/enums.js";
import { recordAudit } from "../../src/common/utils/audit.js";

type MonetaryAidSeed = {
  amount: string;
  currency: "ILS" | "USD" | "JOD";
  targetQuantity: number;
  description: string;
};

type ProjectSeed = {
  name: string;
  description: string;
  startDate: string;
  projectManagerEmail: string;
  parcels: { name: string; targetQuantity: number }[];
  monetaryAids: MonetaryAidSeed[];
  recipientGroup?: "all-families" | "families-with-babies";
};

const projectsToSeed: ProjectSeed[] = [
  {
    name: "Baby Supplies Assistance",
    description: "Hygiene and feeding supplies for every non-deleted household with a child under two.",
    startDate: "2026-01-01",
    projectManagerEmail: "pm1@takaful.org",
    parcels: [{ name: "Baby Supplies Parcel", targetQuantity: 0 }],
    monetaryAids: [],
    recipientGroup: "families-with-babies",
  },
  {
    name: "Water and Sanitation Access",
    description: "Household water storage and treatment supplies for every non-deleted family.",
    startDate: "2026-01-01",
    projectManagerEmail: "pm2@takaful.org",
    parcels: [{ name: "Water-Sanitation Supplies Parcel", targetQuantity: 0 }],
    monetaryAids: [],
    recipientGroup: "all-families",
  },
  {
    name: "Medical Aid for Elderly",
    description: "Chronic-condition monitoring and medicine-organization support for older people; prescription treatment is handled by qualified health providers.",
    startDate: "2026-01-15",
    projectManagerEmail: "pm1@takaful.org",
    parcels: [{ name: "Chronic Disease Medical Kit", targetQuantity: 500 }],
    monetaryAids: [],
  },
  {
    name: "Orphan School Support 2026",
    description: "Clothing and school supplies for orphaned children and students.",
    startDate: "2026-02-01",
    projectManagerEmail: "pm2@takaful.org",
    parcels: [
      { name: "Orphan Clothes", targetQuantity: 300 },
      { name: "Orphan School Aid", targetQuantity: 300 },
    ],
    monetaryAids: [],
  },
  {
    name: "Happy Fiter Orphan Support 2026",
    description: "Seasonal clothing and household cash support for orphaned children and their caregivers.",
    startDate: "2026-03-01",
    projectManagerEmail: "pm3@takaful.org",
    parcels: [{ name: "Orphan Clothes", targetQuantity: 500 }],
    monetaryAids: [{
      amount: "100.00",
      currency: "ILS",
      targetQuantity: 1000,
      description: "Per-family cash assistance for eligible orphan households.",
    }],
  },
  {
    name: "Ramadan Food Assistance 2026",
    description: "Staple food baskets and meal ingredients for households during Ramadan 2026. Active status reflects the seeded programme plan; no distributions are represented by this seed.",
    startDate: "2026-02-01",
    projectManagerEmail: "pm4@takaful.org",
    parcels: [
      { name: "Ramadan Food Basket 2026", targetQuantity: 2000 },
      { name: "Ramadan Hot Meal Kit", targetQuantity: 2000 },
    ],
    monetaryAids: [],
  },
  {
    name: "Winter Warmth 2026",
    description: "Blankets and sleeping mattresses for households facing winter conditions in temporary accommodation.",
    startDate: "2026-11-01",
    projectManagerEmail: "pm5@takaful.org",
    parcels: [
      { name: "Winter Warmth Kit (Blankets)", targetQuantity: 1500 },
      { name: "Winter Comfort Kit (Mattresses)", targetQuantity: 1000 },
    ],
    monetaryAids: [],
  },
  {
    name: "Winter Clothing Support 2026",
    description: "Age-appropriate winter clothing and footwear for displaced children.",
    startDate: "2026-11-01",
    projectManagerEmail: "pm1@takaful.org",
    parcels: [
      { name: "Winter Clothing - Children Ages 5-7", targetQuantity: 350 },
      { name: "Winter Clothing - Children Under 10", targetQuantity: 350 },
      { name: "Winter Clothing - Children Under 12", targetQuantity: 350 },
    ],
    monetaryAids: [],
  },
  {
    name: "School Support 2026",
    description: "Education materials for elementary and middle-school students.",
    startDate: "2026-08-15",
    projectManagerEmail: "pm2@takaful.org",
    parcels: [
      { name: "School Kit - Elementary", targetQuantity: 1500 },
      { name: "School Kit - Secondary", targetQuantity: 500 },
    ],
    monetaryAids: [],
  },
  {
    name: "Housing Appliances Support",
    description: "Basic cooking and household equipment for families rebuilding daily routines.",
    startDate: "2026-01-01",
    projectManagerEmail: "pm3@takaful.org",
    parcels: [{ name: "Basic Household Kit", targetQuantity: 200 }],
    monetaryAids: [],
  },
  {
    name: "Hygiene and Cleaning Support",
    description: "Household hygiene and sanitation parcels for displaced families.",
    startDate: "2026-01-01",
    projectManagerEmail: "pm4@takaful.org",
    parcels: [{ name: "Family Hygiene and Cleaning Kit", targetQuantity: 1000 }],
    monetaryAids: [],
  },
  {
    name: "Higher Education and Student Power Support 2026",
    description: "Higher-education stipends and portable charging support for students with limited access to electricity.",
    startDate: "2026-09-01",
    projectManagerEmail: "pm5@takaful.org",
    parcels: [{ name: "Student Power Bank Support Kit", targetQuantity: 50 }],
    monetaryAids: [{
      amount: "150.00",
      currency: "JOD",
      targetQuantity: 600,
      description: "Per-student higher-education assistance.",
    }],
  },
  {
    name: "Emergency Shelter Assistance",
    description: "Emergency family tents and repair materials for damaged temporary shelters.",
    startDate: "2026-01-01",
    projectManagerEmail: "pm1@takaful.org",
    parcels: [
      { name: "Emergency Family Shelter Kit", targetQuantity: 200 },
      { name: "Shelter Repair Materials Kit", targetQuantity: 500 },
    ],
    monetaryAids: [],
  },
  {
    name: "Emergency Cash Assistance",
    description: "Tiered per-family cash assistance based on assessed household size and needs.",
    startDate: "2026-01-01",
    projectManagerEmail: "pm2@takaful.org",
    parcels: [],
    monetaryAids: [
      {
        amount: "750.00",
        currency: "ILS",
        targetQuantity: 500,
        description: "Per-family assistance for assessed small households.",
      },
      {
        amount: "1500.00",
        currency: "ILS",
        targetQuantity: 200,
        description: "Per-family assistance for assessed large households.",
      },
    ],
  },
];

const includedRelations = {
  projectParcels: true,
  monetaryAids: true,
} satisfies Prisma.ProjectInclude;

const ageOf = (birthDate: Date, now: Date) => {
  let age = now.getFullYear() - birthDate.getFullYear();
  const beforeBirthday = now.getMonth() < birthDate.getMonth()
    || (now.getMonth() === birthDate.getMonth() && now.getDate() < birthDate.getDate());
  if (beforeBirthday) age--;
  return age;
};

export async function seedProjects(prisma: PrismaClient) {
  console.log("  -> Seeding Projects and Project Aids...");

  const [admin, projectManagers, parcelTemplates, familyCohort] = await Promise.all([
    prisma.user.findUnique({ where: { email: "admin@takaful.org" } }),
    prisma.user.findMany({
      where: {
        email: { in: ["pm1@takaful.org", "pm2@takaful.org", "pm3@takaful.org", "pm4@takaful.org", "pm5@takaful.org"] },
      },
    }),
    prisma.parcelTemplate.findMany({
      where: {
        name: {
          in: [...new Set(projectsToSeed.flatMap((project) => project.parcels.map((parcel) => parcel.name)))],
        },
      },
    }),
    prisma.family.findMany({
      where: { deletedAt: null },
      select: {
        members: { select: { birthDate: true } },
      },
    }),
  ]);

  if (!admin?.isActive || admin.role !== UserRole.ADMIN) {
    throw new Error('Active administrator "admin@takaful.org" not found. Run seedUsers first.');
  }

  const projectManagerMap = new Map(projectManagers.map((manager) => [manager.email, manager]));
  for (const project of projectsToSeed) {
    const manager = projectManagerMap.get(project.projectManagerEmail);
    if (!manager?.isActive || manager.role !== UserRole.PROJECT_MANAGER) {
      throw new Error(`Active project manager "${project.projectManagerEmail}" not found. Run seedUsers first.`);
    }
  }

  const parcelTemplateMap = new Map(parcelTemplates.map((parcel) => [parcel.name, parcel]));
  const babyFamilyCount = familyCohort.filter((family) =>
    family.members.some((member) => ageOf(member.birthDate, new Date()) < 2),
  ).length;
  for (const project of projectsToSeed) {
    for (const parcelAid of project.parcels) {
      const parcel = parcelTemplateMap.get(parcelAid.name);
      if (!parcel) {
        throw new Error(`Parcel template "${parcelAid.name}" required by project "${project.name}" was not seeded.`);
      }
      if (parcel.status !== "ACTIVE") {
        throw new Error(`Parcel template "${parcelAid.name}" required by project "${project.name}" is not active.`);
      }
    }
  }

  await prisma.$transaction(async (tx) => {
    for (const projectSeed of projectsToSeed) {
      const existing = await tx.project.findUnique({ where: { name: projectSeed.name } });
      if (existing) continue;

      const manager = projectManagerMap.get(projectSeed.projectManagerEmail);
      if (!manager) {
        throw new Error(`Project manager "${projectSeed.projectManagerEmail}" was not fetched.`);
      }

      const project = await tx.project.create({
        data: {
          name: projectSeed.name,
          description: projectSeed.description,
          startDate: new Date(`${projectSeed.startDate}T00:00:00.000Z`),
          status: ProjectStatus.ACTIVE,
          createdById: admin.id,
          projectManagerId: manager.id,
          projectParcels: {
            create: projectSeed.parcels.map((parcelSeed) => {
              const parcelTemplate = parcelTemplateMap.get(parcelSeed.name);
              if (!parcelTemplate) {
                throw new Error(`Parcel template "${parcelSeed.name}" required by project "${projectSeed.name}" was not fetched.`);
              }
              return {
                parcelTemplateId: parcelTemplate.id,
                targetQuantity: projectSeed.recipientGroup === "all-families"
                  ? familyCohort.length
                  : projectSeed.recipientGroup === "families-with-babies"
                    ? babyFamilyCount
                    : parcelSeed.targetQuantity,
                status: ProjectParcelStatus.ACTIVE,
              };
            }),
          },
          monetaryAids: {
            create: projectSeed.monetaryAids.map((aid) => ({
              targetQuantity: aid.targetQuantity,
              amount: new Prisma.Decimal(aid.amount),
              currency: aid.currency,
              description: aid.description,
              status: ProjectMonetaryAidStatus.ACTIVE,
            })),
          },
        },
        include: includedRelations,
      });

      await recordAudit({
        userId: admin.id,
        principalType: PrincipalType.USER,
        action: AuditAction.CREATE,
        entityType: AuditEntityType.PROJECT,
        entityId: project.id,
        projectId: project.id,
        newValues: project,
      }, tx);

      for (const parcelAid of project.projectParcels) {
        await recordAudit({
          userId: admin.id,
          principalType: PrincipalType.USER,
          action: AuditAction.CREATE,
          entityType: AuditEntityType.PROJECT_PARCEL_AID,
          entityId: parcelAid.id,
          projectId: project.id,
          newValues: parcelAid,
        }, tx);
      }
      for (const monetaryAid of project.monetaryAids) {
        await recordAudit({
          userId: admin.id,
          principalType: PrincipalType.USER,
          action: AuditAction.CREATE,
          entityType: AuditEntityType.PROJECT_MONETARY_AID,
          entityId: monetaryAid.id,
          projectId: project.id,
          newValues: monetaryAid,
        }, tx);
      }
    }
  });

  console.log(`  ✅ Projects seeded (${projectsToSeed.length} projects).`);
}
