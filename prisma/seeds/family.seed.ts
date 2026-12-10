import { prisma } from "../../src/lib/prisma.js";
import { hashPassword } from "../../src/common/utils/password.js";
import { 
  FamilyStatus, 
  Gender, 
  Relationship, 
  EducationLevel, 
  EmploymentStatus, 
  HousingType, 
  MaritalStatus,
  FamilyRequestStatus
} from "../../src/generated/prisma/enums.js";
import { randomUUID } from "node:crypto";

export async function seedFamilies() {
  console.log("  -> Seeding Families (Aggregate)...");

  // 1. Fetch Dependencies
  const rafahBranch = await prisma.branch.findUniqueOrThrow({
    where: { name: "Rafah Main Branch" },
  });
  const researcher = await prisma.user.findUniqueOrThrow({
    where: { email: "res1@takaful.org" },
  });
  const admin = await prisma.user.findUniqueOrThrow({
    where: { email: "admin@takaful.org" },
  });

  const defaultPasswordHash = await hashPassword("Family@2024!");

  // Helper to generate random IDs
  const generateNationalId = () => Math.floor(100000000 + Math.random() * 900000000).toString();
  const generatePhone = () => `059${Math.floor(1000000 + Math.random() * 9000000)}`;

  const familiesData = [
    {
      publicId: "FAM-001",
      phone: generatePhone(),
      original: { governorate: "NORTH_GAZA", city: "Jabalia", neighborhood: "Camp 1" },
      current: { governorate: "RAFAH", city: "Rafah", neighborhood: "Tel al-Sultan" },
      housingType: HousingType.TENT,
      hasElectricity: false,
      hasInternet: false,
      members: [
        { name: "Fatima Ahmed", gender: Gender.FEMALE, age: 35, relationship: Relationship.HEAD, income: 0, orphan: false, disability: false },
      ],
    },
    {
      publicId: "FAM-002",
      phone: generatePhone(),
      original: { governorate: "GAZA", city: "Gaza City", neighborhood: "Rimal" },
      current: { governorate: "RAFAH", city: "Rafah", neighborhood: "Al-Shaboura" },
      housingType: HousingType.TENT,
      hasElectricity: false,
      hasInternet: false,
      members: [
        { name: "Mahmoud Omar", gender: Gender.MALE, age: 65, relationship: Relationship.HEAD, income: 0, orphan: false, disability: true, disease: "Diabetes" },
        { name: "Zainab Omar", gender: Gender.FEMALE, age: 62, relationship: Relationship.SPOUSE, income: 0, orphan: false, disability: false },
      ],
    },
    {
      publicId: "FAM-003",
      phone: generatePhone(),
      original: { governorate: "KHAN_YOUNIS", city: "Khan Younis", neighborhood: "Al-Amal" },
      current: { governorate: "KHAN_YOUNIS", city: "Khan Younis", neighborhood: "Al-Amal" },
      housingType: HousingType.RENT,
      hasElectricity: true,
      hasInternet: true,
      members: [
        { name: "Ahmad Ali", gender: Gender.MALE, age: 28, relationship: Relationship.HEAD, income: 300, orphan: false },
        { name: "Mariam Ali", gender: Gender.FEMALE, age: 25, relationship: Relationship.SPOUSE, income: 0, orphan: false },
      ],
    },
    {
      publicId: "FAM-004",
      phone: generatePhone(),
      original: { governorate: "GAZA", city: "Gaza City", neighborhood: "Shujaiya" },
      current: { governorate: "ABROAD", city: "Cairo", neighborhood: "Nasr City" },
      housingType: HousingType.FULL_HOUSE,
      hasElectricity: true,
      hasInternet: true,
      members: [
        { name: "Yousef Hassan", gender: Gender.MALE, age: 45, relationship: Relationship.HEAD, income: 1000, orphan: false },
        { name: "Salma Hassan", gender: Gender.FEMALE, age: 42, relationship: Relationship.SPOUSE, income: 0, orphan: false },
        { name: "Rami Hassan", gender: Gender.MALE, age: 18, relationship: Relationship.SON, income: 0, orphan: false, eduLevel: EducationLevel.BACHELOR, major: "Computer Science", fees: 2000 },
      ],
    },
    {
      publicId: "FAM-005",
      phone: generatePhone(),
      original: { governorate: "NORTH_GAZA", city: "Beit Lahia", neighborhood: "Al-Atatra" },
      current: { governorate: "RAFAH", city: "Rafah", neighborhood: "Yibna Camp" },
      housingType: HousingType.TOTALLY_DESTROYED,
      hasElectricity: false,
      hasInternet: false,
      members: [
        { name: "Nabil Khalil", gender: Gender.MALE, age: 40, relationship: Relationship.HEAD, income: 0, orphan: false },
        { name: "Huda Khalil", gender: Gender.FEMALE, age: 38, relationship: Relationship.SPOUSE, income: 0, orphan: false },
        // Orphaned children (FAM-005)
        { name: "Ammar Nabil", gender: Gender.MALE, age: 12, relationship: Relationship.SON, income: 0, orphan: true, eduLevel: EducationLevel.PRIMARY, fees: null },
        { name: "Lina Nabil", gender: Gender.FEMALE, age: 10, relationship: Relationship.DAUGHTER, income: 0, orphan: true, eduLevel: EducationLevel.PRIMARY, fees: null },
      ],
    },
    {
      publicId: "FAM-006",
      phone: generatePhone(),
      original: { governorate: "GAZA", city: "Gaza City", neighborhood: "Zeitoun" },
      current: { governorate: "DEIR_AL_BALAH", city: "Deir al-Balah", neighborhood: "Al-Bassa" },
      housingType: HousingType.HOSTING,
      hasElectricity: true,
      hasInternet: false,
      members: [
        { name: "Hassan Saeed", gender: Gender.MALE, age: 50, relationship: Relationship.HEAD, income: 200 },
        { name: "Mona Saeed", gender: Gender.FEMALE, age: 45, relationship: Relationship.SPOUSE },
        { name: "Omar Saeed", gender: Gender.MALE, age: 20, relationship: Relationship.SON, eduLevel: EducationLevel.BACHELOR, major: "Medicine", fees: 5000 },
        { name: "Reem Saeed", gender: Gender.FEMALE, age: 18, relationship: Relationship.DAUGHTER, eduLevel: EducationLevel.SECONDARY, fees: 500 },
        { name: "Kareem Saeed", gender: Gender.MALE, age: 15, relationship: Relationship.SON, eduLevel: EducationLevel.PREPARATORY, fees: 300 },
      ],
    },
    {
      publicId: "FAM-007",
      phone: generatePhone(),
      original: { governorate: "KHAN_YOUNIS", city: "Abasan", neighborhood: "Al-Jadida" },
      current: { governorate: "RAFAH", city: "Rafah", neighborhood: "Al-Mawasi" },
      housingType: HousingType.TENT,
      hasElectricity: false,
      hasInternet: false,
      members: [
        { name: "Ali Mohammed", gender: Gender.MALE, age: 33, relationship: Relationship.HEAD, income: 0 },
        { name: "Aisha Mohammed", gender: Gender.FEMALE, age: 30, relationship: Relationship.SPOUSE },
        { name: "Bilal Ali", gender: Gender.MALE, age: 8, relationship: Relationship.SON, eduLevel: EducationLevel.PRIMARY, fees: null },
        { name: "Sara Ali", gender: Gender.FEMALE, age: 6, relationship: Relationship.DAUGHTER, eduLevel: EducationLevel.KINDERGARTEN, fees: 100 },
        { name: "Yasmin Ali", gender: Gender.FEMALE, age: 4, relationship: Relationship.DAUGHTER },
        { name: "Hussein Ali", gender: Gender.MALE, age: 2, relationship: Relationship.SON },
      ],
    },
    {
      publicId: "FAM-008",
      phone: generatePhone(),
      original: { governorate: "GAZA", city: "Gaza City", neighborhood: "Sabra" },
      current: { governorate: "RAFAH", city: "Rafah", neighborhood: "Tal al-Sultan" },
      housingType: HousingType.TENT,
      hasElectricity: false,
      hasInternet: false,
      members: [
        { name: "Khaled Sami", gender: Gender.MALE, age: 42, relationship: Relationship.HEAD, income: 0, disability: true, disease: "Spinal Injury" },
        { name: "Nour Sami", gender: Gender.FEMALE, age: 39, relationship: Relationship.SPOUSE },
        // Orphaned children (FAM-008)
        { name: "Sami Khaled", gender: Gender.MALE, age: 14, relationship: Relationship.SON, orphan: true },
        { name: "Hala Khaled", gender: Gender.FEMALE, age: 12, relationship: Relationship.DAUGHTER, orphan: true },
        { name: "Mazen Khaled", gender: Gender.MALE, age: 10, relationship: Relationship.SON, orphan: true },
        { name: "Dina Khaled", gender: Gender.FEMALE, age: 8, relationship: Relationship.DAUGHTER, orphan: true },
        { name: "Zaid Khaled", gender: Gender.MALE, age: 5, relationship: Relationship.SON, orphan: true },
      ],
    },
    {
      publicId: "FAM-009",
      phone: generatePhone(),
      original: { governorate: "NORTH_GAZA", city: "Beit Hanoun", neighborhood: "Main St" },
      current: { governorate: "RAFAH", city: "Rafah", neighborhood: "Brazil Camp" },
      housingType: HousingType.TOTALLY_DESTROYED,
      hasElectricity: false,
      hasInternet: false,
      members: [
        { name: "Ibrahim Youssef", gender: Gender.MALE, age: 55, relationship: Relationship.HEAD, income: 0 },
        { name: "Amna Youssef", gender: Gender.FEMALE, age: 50, relationship: Relationship.SPOUSE },
        { name: "Tariq Ibrahim", gender: Gender.MALE, age: 22, relationship: Relationship.SON, eduLevel: EducationLevel.BACHELOR, major: "Software Engineering", fees: 1500 },
        { name: "Rania Ibrahim", gender: Gender.FEMALE, age: 20, relationship: Relationship.DAUGHTER, eduLevel: EducationLevel.BACHELOR, major: "Nursing", fees: 1000 },
        { name: "Ola Ibrahim", gender: Gender.FEMALE, age: 17, relationship: Relationship.DAUGHTER, eduLevel: EducationLevel.SECONDARY, fees: 400 },
        { name: "Anas Ibrahim", gender: Gender.MALE, age: 15, relationship: Relationship.SON, eduLevel: EducationLevel.PREPARATORY, fees: 300 },
        { name: "Malak Ibrahim", gender: Gender.FEMALE, age: 11, relationship: Relationship.DAUGHTER, eduLevel: EducationLevel.PRIMARY, fees: null },
        { name: "Yazan Ibrahim", gender: Gender.MALE, age: 8, relationship: Relationship.SON, eduLevel: EducationLevel.PRIMARY, fees: null },
      ],
    },
    {
      publicId: "FAM-010",
      phone: generatePhone(),
      original: { governorate: "GAZA", city: "Gaza City", neighborhood: "Nasser" },
      current: { governorate: "RAFAH", city: "Rafah", neighborhood: "Shaboura" },
      housingType: HousingType.TENT,
      hasElectricity: true,
      hasInternet: true,
      members: [
        { name: "Sameer Hani", gender: Gender.MALE, age: 31, relationship: Relationship.HEAD, income: 150 },
        { name: "Layla Hani", gender: Gender.FEMALE, age: 29, relationship: Relationship.SPOUSE },
        { name: "Hani Sameer", gender: Gender.MALE, age: 7, relationship: Relationship.SON },
        { name: "Mira Sameer", gender: Gender.FEMALE, age: 3, relationship: Relationship.DAUGHTER },
        { name: "Omar Sameer", gender: Gender.MALE, age: 1, relationship: Relationship.SON },
        { name: "Zainab Sameer", gender: Gender.FEMALE, age: 65, relationship: Relationship.MOTHER },
      ],
    },
    {
      publicId: "FAM-011",
      phone: generatePhone(),
      original: { governorate: "KHAN_YOUNIS", city: "Khan Younis", neighborhood: "Al-Qarara" },
      current: { governorate: "DEIR_AL_BALAH", city: "Deir al-Balah", neighborhood: "Al-Nuseirat" },
      housingType: HousingType.PARTIALLY_DESTROYED,
      hasElectricity: false,
      hasInternet: false,
      members: [
        { name: "Waleed Jaber", gender: Gender.MALE, age: 48, relationship: Relationship.HEAD, income: 100 },
        { name: "Sanaa Waleed", gender: Gender.FEMALE, age: 44, relationship: Relationship.SPOUSE },
        { name: "Jaber Waleed", gender: Gender.MALE, age: 21, relationship: Relationship.SON },
        { name: "Maha Waleed", gender: Gender.FEMALE, age: 19, relationship: Relationship.DAUGHTER, eduLevel: EducationLevel.BACHELOR, major: "Computer Science", fees: 1200 },
        { name: "Rami Waleed", gender: Gender.MALE, age: 16, relationship: Relationship.SON, eduLevel: EducationLevel.SECONDARY, fees: 450 },
        { name: "Hiba Waleed", gender: Gender.FEMALE, age: 13, relationship: Relationship.DAUGHTER },
        { name: "Sajida Waleed", gender: Gender.FEMALE, age: 70, relationship: Relationship.GRANDMOTHER, disease: "Hypertension" },
      ],
    },
    {
      publicId: "FAM-012",
      phone: generatePhone(),
      original: { governorate: "GAZA", city: "Gaza City", neighborhood: "Tuffah" },
      current: { governorate: "RAFAH", city: "Rafah", neighborhood: "Yibna" },
      housingType: HousingType.TENT,
      hasElectricity: false,
      hasInternet: false,
      members: [
        { name: "Fadi Nasser", gender: Gender.MALE, age: 38, relationship: Relationship.HEAD, income: 0 },
        { name: "Rasha Nasser", gender: Gender.FEMALE, age: 36, relationship: Relationship.SPOUSE },
        { name: "Nasser Fadi", gender: Gender.MALE, age: 17, relationship: Relationship.SON },
        { name: "Maysa Fadi", gender: Gender.FEMALE, age: 15, relationship: Relationship.DAUGHTER },
        { name: "Firas Fadi", gender: Gender.MALE, age: 13, relationship: Relationship.SON },
        { name: "Aya Fadi", gender: Gender.FEMALE, age: 10, relationship: Relationship.DAUGHTER },
        { name: "Karam Fadi", gender: Gender.MALE, age: 8, relationship: Relationship.SON },
        { name: "Layan Fadi", gender: Gender.FEMALE, age: 5, relationship: Relationship.DAUGHTER },
        { name: "Adam Fadi", gender: Gender.MALE, age: 1, relationship: Relationship.SON }, // Added via Approved Request
      ],
    }
  ];

  // Helper to map age to birthDate
  const getBirthDate = (age: number) => {
    const d = new Date();
    d.setFullYear(d.getFullYear() - age);
    return d;
  };

  for (const fam of familiesData) {
    const family = await prisma.family.create({
      data: {
        publicId: fam.publicId,
        branchId: rafahBranch.id,
        passwordHash: defaultPasswordHash,
        primaryPhone: fam.phone,
        mustChangePassword: true,
        status: FamilyStatus.VERIFIED,
        createdById: researcher.id,
        verifiedById: admin.id,
        verifiedAt: new Date(),
        
        originalAddress: {
          create: {
            governorate: fam.original.governorate as any,
            city: fam.original.city,
            neighborhood: fam.original.neighborhood,
          }
        },
        currentAddress: {
          create: {
            governorate: fam.current.governorate as any,
            city: fam.current.city,
            neighborhood: fam.current.neighborhood,
          }
        },
        assessment: {
          create: {
            assessedById: researcher.id,
            monthlyFamilyIncome: 0,
            housingType: fam.housingType,
            isDisplaced: fam.current.governorate !== "ABROAD",
            isRegisteredInCamp: fam.housingType === HousingType.TENT,
            hasElectricity: fam.hasElectricity,
            hasInternet: fam.hasInternet,
          }
        },
        members: {
          create: fam.members.map(m => ({
            createdById: researcher.id,
            nationalId: generateNationalId(),
            fullName: m.name,
            gender: m.gender,
            birthDate: getBirthDate(m.age),
            relationship: m.relationship,
            educationLevel: (m as any).eduLevel || EducationLevel.NONE,
            educationMajor: (m as any).major || null,
            educationFees: (m as any).fees ? (m as any).fees : null,
            employmentStatus: EmploymentStatus.UNEMPLOYED,
            monthlyIncome: m.income || 0,
            hasDisability: (m as any).disability || false,
            hasChronicDisease: !!(m as any).disease,
            diseaseName: (m as any).disease || null,
            isOrphan: m.orphan || false,
          }))
        }
      }
    });

    // Simulate some Approved Update Requests
    if (fam.publicId === "FAM-001") {
      await prisma.familyRequest.create({
        data: {
          familyId: family.id,
          title: "Update Current Address",
          beforeData: { city: "Gaza City" },
          afterData: { city: "Rafah" },
          status: FamilyRequestStatus.APPROVED,
          reviewedById: admin.id,
          reviewedAt: new Date(),
        }
      });
    } else if (fam.publicId === "FAM-012") {
      await prisma.familyRequest.create({
        data: {
          familyId: family.id,
          title: "Add Newborn Member",
          beforeData: { membersCount: 8 },
          afterData: { membersCount: 9 },
          status: FamilyRequestStatus.APPROVED,
          reviewedById: admin.id,
          reviewedAt: new Date(),
        }
      });
    } else if (fam.publicId === "FAM-005") {
       await prisma.familyRequest.create({
        data: {
          familyId: family.id,
          title: "Housing Status Update",
          beforeData: { housingType: HousingType.TENT },
          afterData: { housingType: HousingType.TOTALLY_DESTROYED },
          status: FamilyRequestStatus.PENDING,
        }
      });
    }
  }

  // Create a generic PENDING creation request
  await prisma.familyRequest.create({
    data: {
      familyId: (await prisma.family.findFirstOrThrow()).id, // Dummy link for schema, usually null in real flow
      title: "Register New Family (Pending Review)",
      beforeData: { status: "NONE" },
      afterData: { familyName: "Al-Masri", members: 4, location: "Rafah" },
      status: FamilyRequestStatus.PENDING,
    }
  });

  console.log(`  ✅ Families seeded.`);
}