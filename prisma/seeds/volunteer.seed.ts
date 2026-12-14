import { randomUUID } from "node:crypto";
import type { PrismaClient } from "../../src/generated/prisma/client.js";
import { Prisma } from "../../src/generated/prisma/client.js";
import {
  AuditAction,
  AuditEntityType,
  FinancialTransactionType,
  PrincipalType,
  ProjectExpenseCategory,
  ProjectStatus,
  UserRole,
  VolunteerStatus,
} from "../../src/generated/prisma/enums.js";
import { recordAudit } from "../../src/common/utils/audit.js";
import * as projectFundRepository from "../../src/modules/project/project-funds/fund.repository.js";

type VolunteerSeed = {
  key: string;
  fullName: string;
  phone: string;
  skills: string;
  status: VolunteerStatus;
  reviewerEmail?: string;
  reviewedAt?: string;
  rejectionReason?: string;
};

type AssignmentSeed = {
  volunteerKey: string;
  projectName: string;
  assignedByEmail: string;
  assignedAt: string;
  notes: string;
};

type StipendSeed = {
  volunteerKey: string;
  projectName: string;
  month: number;
  year: number;
  amount: string;
  paidAt: string;
  paidByEmail: string;
};

const volunteersToSeed: VolunteerSeed[] = [
  {
    key: "field-coordinator-01",
    fullName: "Mariam Abu Hani",
    phone: "+970590000101",
    skills: "Community outreach, beneficiary registration, Arabic-English interpretation",
    status: VolunteerStatus.APPROVED,
    reviewerEmail: "admin@takaful.org",
    reviewedAt: "2026-02-12T10:00:00.000Z",
  },
  {
    key: "logistics-support-02",
    fullName: "Yousef Al-Khatib",
    phone: "+970590000102",
    skills: "Warehouse coordination, stock counts, safe loading",
    status: VolunteerStatus.APPROVED,
    reviewerEmail: "hr@takaful.org",
    reviewedAt: "2026-02-18T11:30:00.000Z",
  },
  {
    key: "education-support-03",
    fullName: "Rana Abu Samra",
    phone: "+970590000103",
    skills: "Learning support, child-friendly activities, school-kit preparation",
    status: VolunteerStatus.APPROVED,
    reviewerEmail: "admin@takaful.org",
    reviewedAt: "2026-03-03T09:15:00.000Z",
  },
  {
    key: "shelter-outreach-04",
    fullName: "Omar Al-Najjar",
    phone: "+970590000104",
    skills: "Shelter-kit distribution, field coordination, needs documentation",
    status: VolunteerStatus.APPROVED,
    reviewerEmail: "hr@takaful.org",
    reviewedAt: "2026-03-11T12:00:00.000Z",
  },
  {
    key: "community-liaison-05",
    fullName: "Dina Al-Masri",
    phone: "+970590000105",
    skills: "Community liaison, hotline triage, referral follow-up",
    status: VolunteerStatus.APPROVED,
    reviewerEmail: "admin@takaful.org",
    reviewedAt: "2026-04-04T08:45:00.000Z",
  },
  {
    key: "distribution-support-06",
    fullName: "Khaled Abu Rashed",
    phone: "+970590000106",
    skills: "Distribution-site setup, queue support, inventory reconciliation",
    status: VolunteerStatus.APPROVED,
    reviewerEmail: "hr@takaful.org",
    reviewedAt: "2026-04-19T13:20:00.000Z",
  },
  {
    key: "health-outreach-07",
    fullName: "Lina Al-Qudra",
    phone: "+970590000107",
    skills: "Health-awareness outreach, appointment coordination, first-aid training",
    status: VolunteerStatus.APPROVED,
    reviewerEmail: "admin@takaful.org",
    reviewedAt: "2026-05-02T10:10:00.000Z",
  },
  {
    key: "family-support-08",
    fullName: "Sami Abu Dayer",
    phone: "+970590000108",
    skills: "Family assistance referrals, data entry, field visit scheduling",
    status: VolunteerStatus.APPROVED,
    reviewerEmail: "hr@takaful.org",
    reviewedAt: "2026-05-17T14:00:00.000Z",
  },
  {
    key: "winter-response-09",
    fullName: "Huda Al-Agha",
    phone: "+970590000109",
    skills: "Winter-kit packing, community communication, stock tracking",
    status: VolunteerStatus.APPROVED,
    reviewerEmail: "admin@takaful.org",
    reviewedAt: "2026-06-08T09:30:00.000Z",
  },
  {
    key: "food-programme-10",
    fullName: "Fadi Abu Taha",
    phone: "+970590000110",
    skills: "Food-parcel preparation, logistics, distribution-site support",
    status: VolunteerStatus.APPROVED,
    reviewerEmail: "hr@takaful.org",
    reviewedAt: "2026-06-23T11:10:00.000Z",
  },
  {
    key: "pending-registration-11",
    fullName: "Noor Al-Batsh",
    phone: "+970590000111",
    skills: "Community outreach, translation",
    status: VolunteerStatus.PENDING,
  },
  {
    key: "pending-registration-12",
    fullName: "Tareq Abu Jame",
    phone: "+970590000112",
    skills: "Transport coordination, warehouse support",
    status: VolunteerStatus.PENDING,
  },
  {
    key: "pending-registration-13",
    fullName: "Salma Al-Hessi",
    phone: "+970590000113",
    skills: "Education support, community engagement",
    status: VolunteerStatus.PENDING,
  },
  {
    key: "rejected-application-14",
    fullName: "Nabil Abu Sitta",
    phone: "+970590000114",
    skills: "General field support",
    status: VolunteerStatus.REJECTED,
    reviewerEmail: "hr@takaful.org",
    reviewedAt: "2026-07-07T10:00:00.000Z",
    rejectionReason: "Availability did not match the current field schedule.",
  },
  {
    key: "cancelled-application-15",
    fullName: "Abeer Al-Shawwa",
    phone: "+970590000115",
    skills: "Community outreach, event support",
    status: VolunteerStatus.CANCELLED,
    reviewerEmail: "admin@takaful.org",
    reviewedAt: "2026-07-14T12:30:00.000Z",
  },
];

const assignmentsToSeed: AssignmentSeed[] = [
  {
    volunteerKey: "field-coordinator-01",
    projectName: "Ramadan Food Assistance 2026",
    assignedByEmail: "hr@takaful.org",
    assignedAt: "2026-09-02T09:00:00.000Z",
    notes: "Coordinate community outreach and beneficiary-flow support at food-kit distribution sites.",
  },
  {
    volunteerKey: "logistics-support-02",
    projectName: "Orphan School Support 2026",
    assignedByEmail: "pm2@takaful.org",
    assignedAt: "2026-09-05T10:00:00.000Z",
    notes: "Support school-kit packing and dispatch planning for enrolled children.",
  },
  {
    volunteerKey: "education-support-03",
    projectName: "School Support 2026",
    assignedByEmail: "admin@takaful.org",
    assignedAt: "2026-09-08T08:30:00.000Z",
    notes: "Help prepare learning materials and coordinate family collection times.",
  },
  {
    volunteerKey: "shelter-outreach-04",
    projectName: "Emergency Shelter Assistance",
    assignedByEmail: "pm1@takaful.org",
    assignedAt: "2026-09-12T11:15:00.000Z",
    notes: "Assist with shelter-kit logistics and community communication at field sites.",
  },
  {
    volunteerKey: "community-liaison-05",
    projectName: "Hygiene and Cleaning Support",
    assignedByEmail: "hr@takaful.org",
    assignedAt: "2026-09-16T09:45:00.000Z",
    notes: "Support hygiene-kit distribution coordination and referral follow-up.",
  },
  {
    volunteerKey: "distribution-support-06",
    projectName: "Winter Warmth 2026",
    assignedByEmail: "admin@takaful.org",
    assignedAt: "2026-11-02T13:00:00.000Z",
    notes: "Support winter-kit inventory checks, packing, and dispatch.",
  },
  {
    volunteerKey: "health-outreach-07",
    projectName: "Medical Aid for Elderly",
    assignedByEmail: "pm1@takaful.org",
    assignedAt: "2026-09-24T10:30:00.000Z",
    notes: "Coordinate appointment reminders and non-clinical community outreach.",
  },
  {
    volunteerKey: "family-support-08",
    projectName: "Emergency Cash Assistance",
    assignedByEmail: "pm2@takaful.org",
    assignedAt: "2026-09-28T08:45:00.000Z",
    notes: "Support family appointment scheduling and non-financial referral follow-up.",
  },
];

const stipendsToSeed: StipendSeed[] = [
  {
    volunteerKey: "field-coordinator-01",
    projectName: "Ramadan Food Assistance 2026",
    month: 10,
    year: 2026,
    amount: "180.00",
    paidAt: "2026-10-10T12:00:00.000Z",
    paidByEmail: "admin@takaful.org",
  },
  {
    volunteerKey: "field-coordinator-01",
    projectName: "Ramadan Food Assistance 2026",
    month: 11,
    year: 2026,
    amount: "180.00",
    paidAt: "2026-11-10T12:00:00.000Z",
    paidByEmail: "finance1@takaful.org",
  },
  {
    volunteerKey: "logistics-support-02",
    projectName: "Orphan School Support 2026",
    month: 10,
    year: 2026,
    amount: "160.00",
    paidAt: "2026-10-15T12:00:00.000Z",
    paidByEmail: "finance1@takaful.org",
  },
  {
    volunteerKey: "logistics-support-02",
    projectName: "Orphan School Support 2026",
    month: 12,
    year: 2026,
    amount: "160.00",
    paidAt: "2026-12-12T12:00:00.000Z",
    paidByEmail: "admin@takaful.org",
  },
  {
    volunteerKey: "education-support-03",
    projectName: "School Support 2026",
    month: 11,
    year: 2026,
    amount: "150.00",
    paidAt: "2026-11-12T12:00:00.000Z",
    paidByEmail: "admin@takaful.org",
  },
  {
    volunteerKey: "shelter-outreach-04",
    projectName: "Emergency Shelter Assistance",
    month: 11,
    year: 2026,
    amount: "175.00",
    paidAt: "2026-11-18T12:00:00.000Z",
    paidByEmail: "finance1@takaful.org",
  },
  {
    volunteerKey: "community-liaison-05",
    projectName: "Hygiene and Cleaning Support",
    month: 12,
    year: 2026,
    amount: "140.00",
    paidAt: "2026-12-05T12:00:00.000Z",
    paidByEmail: "finance1@takaful.org",
  },
  {
    volunteerKey: "distribution-support-06",
    projectName: "Winter Warmth 2026",
    month: 12,
    year: 2026,
    amount: "165.00",
    paidAt: "2026-12-09T12:00:00.000Z",
    paidByEmail: "admin@takaful.org",
  },
];

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const getSeedMarker = (value: unknown) =>
  isRecord(value) && typeof value.seedMarker === "string" ? value.seedMarker : null;

const recordSeedAuditOnce = async (
  tx: Prisma.TransactionClient,
  data: Parameters<typeof recordAudit>[0],
  seedMarker: string,
) => {
  const priorAudits = await tx.auditLog.findMany({
    where: {
      entityType: data.entityType,
      entityId: data.entityId,
      action: data.action,
    },
    select: { newValues: true },
  });
  if (priorAudits.some((audit) => getSeedMarker(audit.newValues) === seedMarker)) return;

  await recordAudit({
    ...data,
    newValues: {
      ...(isRecord(data.newValues) ? data.newValues : {}),
      seedMarker,
    },
  }, tx);
};

export async function seedVolunteers(prisma: PrismaClient) {
  console.log("  -> Seeding Volunteers, Project Assignments, and Stipends...");

  await prisma.$transaction(async (tx) => {
    const users = await tx.user.findMany({
      where: {
        email: {
          in: [
            "admin@takaful.org",
            "hr@takaful.org",
            "finance1@takaful.org",
            "pm1@takaful.org",
            "pm2@takaful.org",
          ],
        },
      },
    });
    const usersByEmail = new Map(users.map((user) => [user.email, user]));
    const requireUser = (email: string, role: UserRole) => {
      const user = usersByEmail.get(email);
      if (!user?.isActive || user.role !== role) {
        throw new Error(`Active ${role} user "${email}" not found. Run seedUsers first.`);
      }
      return user;
    };
    const admin = requireUser("admin@takaful.org", UserRole.ADMIN);
    const hr = requireUser("hr@takaful.org", UserRole.HR);
    const financeManager = requireUser("finance1@takaful.org", UserRole.FINANCE_MANAGER);
    requireUser("pm1@takaful.org", UserRole.PROJECT_MANAGER);
    requireUser("pm2@takaful.org", UserRole.PROJECT_MANAGER);

    const createAudits = await tx.auditLog.findMany({
      where: { entityType: AuditEntityType.VOLUNTEER, action: AuditAction.CREATE },
      select: { entityId: true, newValues: true },
    });
    const volunteerIdsByKey = new Map<string, bigint>();
    for (const audit of createAudits) {
      if (!isRecord(audit.newValues)) continue;
      const marker = getSeedMarker(audit.newValues);
      const key = marker?.startsWith("volunteer:create:")
        ? marker.slice("volunteer:create:".length)
        : null;
      if (key && audit.entityId !== null) volunteerIdsByKey.set(key, audit.entityId);
    }

    const volunteersByKey = new Map<
      string,
      NonNullable<Awaited<ReturnType<typeof tx.volunteer.findUnique>>>
    >();
    for (const volunteerSeed of volunteersToSeed) {
      const priorId = volunteerIdsByKey.get(volunteerSeed.key);
      const priorVolunteer = priorId === undefined
        ? null
        : await tx.volunteer.findUnique({ where: { id: priorId } });
      if (priorId !== undefined && !priorVolunteer) {
        throw new Error(`Seed audit refers to missing volunteer "${volunteerSeed.key}".`);
      }

      const email = priorVolunteer?.email ?? `volunteer.${randomUUID()}@seed.takaful.test`;
      const existingEmail = await tx.volunteer.findUnique({ where: { email } });
      if (existingEmail && existingEmail.id !== priorVolunteer?.id) {
        throw new Error(`Generated volunteer email "${email}" is already in use.`);
      }

      const volunteer = await tx.volunteer.upsert({
        where: { email },
        update: {
          fullName: volunteerSeed.fullName,
          phone: volunteerSeed.phone,
          skills: volunteerSeed.skills,
          status: volunteerSeed.status === VolunteerStatus.PENDING
            ? VolunteerStatus.PENDING
            : priorVolunteer?.status ?? VolunteerStatus.PENDING,
          reviewedById: volunteerSeed.status === VolunteerStatus.PENDING
            ? null
            : priorVolunteer?.reviewedById ?? null,
          reviewedAt: volunteerSeed.status === VolunteerStatus.PENDING
            ? null
            : priorVolunteer?.reviewedAt ?? null,
          rejectionReason: volunteerSeed.status === VolunteerStatus.PENDING
            ? null
            : priorVolunteer?.rejectionReason ?? null,
        },
        create: {
          fullName: volunteerSeed.fullName,
          email,
          phone: volunteerSeed.phone,
          skills: volunteerSeed.skills,
          status: VolunteerStatus.PENDING,
        },
      });

      await recordSeedAuditOnce(tx, {
        userId: admin.id,
        principalType: PrincipalType.USER,
        action: AuditAction.CREATE,
        entityType: AuditEntityType.VOLUNTEER,
        entityId: volunteer.id,
        oldValues: null,
        newValues: volunteer,
      }, `volunteer:create:${volunteerSeed.key}`);

      if (volunteerSeed.status !== VolunteerStatus.PENDING) {
        const reviewerEmail = volunteerSeed.reviewerEmail;
        const reviewer = reviewerEmail === "hr@takaful.org"
          ? hr
          : reviewerEmail === "admin@takaful.org"
            ? admin
            : null;
        if (!reviewer || !volunteerSeed.reviewedAt) {
          throw new Error(`Review details missing for volunteer "${volunteerSeed.key}".`);
        }

        const action = volunteerSeed.status === VolunteerStatus.APPROVED
          ? AuditAction.VERIFY
          : volunteerSeed.status === VolunteerStatus.REJECTED
            ? AuditAction.REJECT
            : AuditAction.CANCEL;
        const oldVolunteer = volunteer;
        const updatedVolunteer = await tx.volunteer.update({
          where: { id: volunteer.id },
          data: {
            status: volunteerSeed.status,
            reviewedById: reviewer.id,
            reviewedAt: new Date(volunteerSeed.reviewedAt),
            rejectionReason: volunteerSeed.rejectionReason ?? null,
          },
        });
        await recordSeedAuditOnce(tx, {
          userId: reviewer.id,
          principalType: PrincipalType.USER,
          action,
          entityType: AuditEntityType.VOLUNTEER,
          entityId: updatedVolunteer.id,
          oldValues: oldVolunteer,
          newValues: updatedVolunteer,
        }, `volunteer:${action.toLowerCase()}:${volunteerSeed.key}`);
        volunteersByKey.set(volunteerSeed.key, updatedVolunteer);
      } else {
        const pendingVolunteer = volunteer.status === VolunteerStatus.PENDING
          && volunteer.reviewedById === null
          && volunteer.reviewedAt === null
          && volunteer.rejectionReason === null
          ? volunteer
          : await tx.volunteer.update({
            where: { id: volunteer.id },
            data: {
              status: VolunteerStatus.PENDING,
              reviewedById: null,
              reviewedAt: null,
              rejectionReason: null,
            },
          });
        volunteersByKey.set(volunteerSeed.key, pendingVolunteer);
      }
    }

    const projects = await tx.project.findMany({
      where: {
        name: { in: [...new Set(assignmentsToSeed.map((assignment) => assignment.projectName))] },
        status: ProjectStatus.ACTIVE,
      },
      include: { projectManager: true, projectFunds: { include: { financialAccount: true } } },
    });
    const projectsByName = new Map(projects.map((project) => [project.name, project]));

    for (const assignmentSeed of assignmentsToSeed) {
      const volunteer = volunteersByKey.get(assignmentSeed.volunteerKey);
      const project = projectsByName.get(assignmentSeed.projectName);
      const assignedBy = usersByEmail.get(assignmentSeed.assignedByEmail);
      if (!volunteer || volunteer.status !== VolunteerStatus.APPROVED) {
        throw new Error(`Approved volunteer "${assignmentSeed.volunteerKey}" was not seeded.`);
      }
      if (!project) {
        throw new Error(`Active project "${assignmentSeed.projectName}" was not found. Run seedProjects first.`);
      }
      if (!assignedBy?.isActive) {
        throw new Error(`Active assigning user "${assignmentSeed.assignedByEmail}" was not found.`);
      }
      if (assignedBy.role === UserRole.PROJECT_MANAGER && project.projectManagerId !== assignedBy.id) {
        throw new Error(`Project manager "${assignedBy.email}" does not manage "${project.name}".`);
      }
      const canAssignVolunteers = assignedBy.role === UserRole.ADMIN
        || assignedBy.role === UserRole.HR
        || assignedBy.role === UserRole.PROJECT_MANAGER;
      if (!canAssignVolunteers) {
        throw new Error(`User "${assignedBy.email}" is not allowed to assign project volunteers.`);
      }

      const existing = await tx.volunteerAssignment.findUnique({
        where: {
          volunteerId_projectId: { volunteerId: volunteer.id, projectId: project.id },
        },
      });
      const assignment = await tx.volunteerAssignment.upsert({
        where: {
          volunteerId_projectId: { volunteerId: volunteer.id, projectId: project.id },
        },
        update: {
          assignedById: assignedBy.id,
          assignedAt: new Date(assignmentSeed.assignedAt),
          notes: assignmentSeed.notes,
        },
        create: {
          volunteerId: volunteer.id,
          projectId: project.id,
          assignedById: assignedBy.id,
          assignedAt: new Date(assignmentSeed.assignedAt),
          notes: assignmentSeed.notes,
        },
      });
      await recordSeedAuditOnce(tx, {
        userId: assignedBy.id,
        principalType: PrincipalType.USER,
        action: AuditAction.ASSIGN,
        entityType: AuditEntityType.VOLUNTEER_ASSIGNMENT,
        entityId: assignment.id,
        projectId: project.id,
        oldValues: existing,
        newValues: assignment,
      }, `volunteer-assignment:${assignmentSeed.volunteerKey}:${assignmentSeed.projectName}`);
    }

    for (const stipendSeed of stipendsToSeed) {
      const volunteer = volunteersByKey.get(stipendSeed.volunteerKey);
      const project = projectsByName.get(stipendSeed.projectName);
      const paidBy = stipendSeed.paidByEmail === "admin@takaful.org" ? admin : financeManager;
      if (!volunteer || !project) {
        throw new Error(`Volunteer or project missing for stipend "${stipendSeed.volunteerKey}".`);
      }
      const fund = project.projectFunds.find((projectFund) =>
        projectFund.financialAccount.currency === "USD"
      );
      if (!fund) {
        throw new Error(`USD project fund for "${project.name}" is missing. Run seedFinancial first.`);
      }

      const key = `${stipendSeed.volunteerKey}:${stipendSeed.year}-${String(stipendSeed.month).padStart(2, "0")}`;
      const description = `Volunteer field-service stipend ${key} [seed:volunteer-stipend:v1:${key}]`;
      const amount = new Prisma.Decimal(stipendSeed.amount);
      const existingExpense = await tx.projectExpense.findFirst({
        where: { projectFundId: fund.id, description },
      });
      if (existingExpense && (
        existingExpense.volunteerId !== volunteer.id
        || existingExpense.category !== ProjectExpenseCategory.VOLUNTEERS
        || !existingExpense.amount.equals(amount)
      )) {
        throw new Error(`Existing volunteer stipend "${key}" has inconsistent values.`);
      }

      const expense = existingExpense ?? await tx.projectExpense.create({
        data: {
          projectFundId: fund.id,
          volunteerId: volunteer.id,
          category: ProjectExpenseCategory.VOLUNTEERS,
          amount,
          description,
          createdById: paidBy.id,
          createdAt: new Date(stipendSeed.paidAt),
        },
      });
      const existingTransaction = await tx.financialTransaction.findUnique({
        where: { projectExpenseId: expense.id },
      });
      const transaction = existingTransaction ?? await tx.financialTransaction.create({
        data: {
          transactionType: FinancialTransactionType.PROJECT_EXPENSE,
          amount,
          currency: fund.financialAccount.currency,
          notes: `Volunteer stipend paid for ${stipendSeed.year}-${String(stipendSeed.month).padStart(2, "0")}`,
          sourceAccountId: fund.financialAccountId,
          projectFundId: fund.id,
          projectExpenseId: expense.id,
          createdById: paidBy.id,
          createdAt: new Date(stipendSeed.paidAt),
        },
      });
      if (transaction.transactionType !== FinancialTransactionType.PROJECT_EXPENSE
        || transaction.currency !== fund.financialAccount.currency
        || transaction.sourceAccountId !== fund.financialAccountId
        || transaction.projectFundId !== fund.id
        || !transaction.amount.equals(amount)) {
        throw new Error(`Existing financial transaction for stipend "${key}" is inconsistent.`);
      }
      if (!existingTransaction) await projectFundRepository.touch(fund.id, tx);

      if (!existingExpense) {
        await recordSeedAuditOnce(tx, {
          userId: paidBy.id,
          principalType: PrincipalType.USER,
          action: AuditAction.CREATE,
          entityType: AuditEntityType.PROJECT_EXPENSE,
          entityId: expense.id,
          projectId: project.id,
          oldValues: null,
          newValues: { projectExpense: expense, financialTransaction: transaction },
        }, `volunteer-stipend-expense:${key}`);
      }
      if (!existingTransaction) {
        await recordSeedAuditOnce(tx, {
          userId: paidBy.id,
          principalType: PrincipalType.USER,
          action: AuditAction.CREATE,
          entityType: AuditEntityType.FINANCIAL_TRANSACTION,
          entityId: transaction.id,
          projectId: project.id,
          oldValues: null,
          newValues: { projectExpense: expense, financialTransaction: transaction },
        }, `volunteer-stipend-transaction:${key}`);
      }
      await recordSeedAuditOnce(tx, {
        userId: paidBy.id,
        principalType: PrincipalType.USER,
        action: AuditAction.PAY_SALARY,
        entityType: AuditEntityType.PROJECT_EXPENSE,
        entityId: expense.id,
        projectId: project.id,
        oldValues: { paid: false },
        newValues: {
          paid: true,
          volunteerId: volunteer.id,
          projectExpense: expense,
          financialTransaction: transaction,
        },
      }, `volunteer-stipend-paid:${key}`);
    }
  }, { timeout: 60_000 });

  console.log("  ✅ Volunteers, assignments, stipend expenses, and payment transactions seeded.");
}
