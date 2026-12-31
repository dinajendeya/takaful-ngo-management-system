import { afterAll, beforeAll, beforeEach } from "vitest";
import { validateTestDatabaseUrl } from "./test-database-url.js";

process.env.DATABASE_URL = validateTestDatabaseUrl(process.env.DATABASE_URL_TEST);
process.env.JWT_SECRET ??= "integration-test-secret";

// initialize prisma after copying DATABASE_URL_TEST
const { prisma } = await import("../../src/lib/prisma.js");

const clearTestDatabase = async () => {
  await prisma.$transaction([
    prisma.verificationToken.deleteMany(),
    prisma.auditLog.deleteMany(),
    prisma.financialTransaction.deleteMany(),
    prisma.salaryPayment.deleteMany(),
    prisma.userSalary.deleteMany(),
    prisma.expense.deleteMany(),
    prisma.projectExpense.deleteMany(),
    prisma.familyReceivedMonetary.deleteMany(),
    prisma.projectMonetaryAid.deleteMany(),
    prisma.projectFund.deleteMany(),
    prisma.financialAccount.deleteMany(),
    prisma.inventoryTransactionItem.deleteMany(),
    prisma.inventoryTransactionParcel.deleteMany(),
    prisma.inventoryTransaction.deleteMany(),
    prisma.donationMonetary.deleteMany(),
    prisma.donationItem.deleteMany(),
    prisma.donationParcel.deleteMany(),
    prisma.donation.deleteMany(),
    prisma.donorAccount.deleteMany(),
    prisma.donor.deleteMany(),
    prisma.familyReceivedParcel.deleteMany(),
    prisma.distribution.deleteMany(),
    prisma.volunteerAssignment.deleteMany(),
    prisma.volunteer.deleteMany(),
    prisma.projectParcelAid.deleteMany(),
    prisma.project.deleteMany(),
    prisma.inventoryParcel.deleteMany(),
    prisma.inventoryItem.deleteMany(),
    prisma.inventory.deleteMany(),
    prisma.parcelItem.deleteMany(),
    prisma.parcelTemplate.deleteMany(),
    prisma.item.deleteMany(),
    prisma.category.deleteMany(),
    prisma.familyRequest.deleteMany(),
    prisma.familyAssessment.deleteMany(),
    prisma.familyMember.deleteMany(),
    prisma.family.deleteMany(),
    prisma.address.deleteMany(),
    prisma.user.deleteMany(),
    prisma.branch.deleteMany(),
  ]);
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
