import type { Prisma, PrismaClient } from "../../src/generated/prisma/client.js";
import {
  AuditAction,
  AuditEntityType,
  EducationLevel,
  EmploymentStatus,
  FamilyRequestStatus,
  FamilyStatus,
  GazaGovernorate,
  Gender,
  HousingType,
  MaritalStatus,
  PrincipalType,
  Relationship,
  UserRole,
} from "../../src/generated/prisma/enums.js";
import { recordAudit } from "../../src/common/utils/audit.js";
import { hashPassword } from "../../src/common/utils/password.js";

type AddressSeed = {
  governorate: GazaGovernorate;
  city: string;
  neighborhood: string;
  street: string;
  nearbyLandmark: string;
};

type MemberSeed = {
  name: string;
  age: number;
  gender: Gender;
  relationship: Relationship;
  income?: number;
  educationLevel?: EducationLevel;
  educationMajor?: string;
  educationFees?: number | null;
  employmentStatus?: EmploymentStatus;
  maritalStatus?: MaritalStatus;
  isOrphan?: boolean;
  isBasedInGaza?: boolean;
  hasDisability?: boolean;
  disabilityType?: string;
  hasChronicDisease?: boolean;
  diseaseName?: string;
};

type FamilySeed = {
  publicId: string;
  phone: string;
  emergencyPhone: string;
  originalAddress: AddressSeed;
  currentAddress: AddressSeed;
  members: MemberSeed[];
  housingType: HousingType;
  displaced: boolean;
  registeredInCamp: boolean;
  hasElectricity: boolean;
  hasInternet: boolean;
  rentCost?: number;
  assessmentNotes: string;
  pendingRegistration?: boolean;
};

type RequestSeed = {
  familyPublicId: string;
  title: string;
  beforeData: Prisma.InputJsonValue;
  afterData: Prisma.InputJsonValue;
  status: FamilyRequestStatus;
  justification: string;
};

const address = (
  governorate: GazaGovernorate,
  city: string,
  neighborhood: string,
  street: string,
  nearbyLandmark: string,
): AddressSeed => ({ governorate, city, neighborhood, street, nearbyLandmark });

const male = (name: string, age: number, relationship: Relationship, income = 0): MemberSeed => ({
  name,
  age,
  gender: Gender.MALE,
  relationship,
  income,
});

const female = (name: string, age: number, relationship: Relationship, income = 0): MemberSeed => ({
  name,
  age,
  gender: Gender.FEMALE,
  relationship,
  income,
});

const child = (
  name: string,
  age: number,
  gender: Gender,
  relationship: Relationship,
  options: Pick<MemberSeed, "isOrphan" | "educationLevel" | "educationMajor" | "educationFees" | "hasDisability" | "disabilityType" | "hasChronicDisease" | "diseaseName"> = {},
): MemberSeed => ({
  name,
  age,
  gender,
  relationship,
  employmentStatus: EmploymentStatus.STUDENT,
  educationLevel: age < 6
    ? EducationLevel.KINDERGARTEN
    : age < 13
      ? EducationLevel.PRIMARY
      : age < 16
        ? EducationLevel.PREPARATORY
        : EducationLevel.SECONDARY,
  educationFees: null,
  ...options,
});

const familySeeds: FamilySeed[] = [
  {
    publicId: "FAM-2026-001",
    phone: "+970 59 800 1001",
    emergencyPhone: "+970 59 800 2001",
    originalAddress: address(GazaGovernorate.NORTH_GAZA, "Jabalia", "Jabalia Camp", "Block 4, local lane", "Jabalia market"),
    currentAddress: address(GazaGovernorate.RAFAH, "Rafah", "Al-Mawasi", "Shelter access road", "Community aid point"),
    members: [
      { ...female("Mariam Khalil", 38, Relationship.HEAD, 0), maritalStatus: MaritalStatus.WIDOWED, hasChronicDisease: true, diseaseName: "Type 2 diabetes" },
    ],
    housingType: HousingType.TENT,
    displaced: true,
    registeredInCamp: true,
    hasElectricity: false,
    hasInternet: false,
    assessmentNotes: "Single adult household displaced from Jabalia and currently staying in temporary shelter in Rafah.",
  },
  {
    publicId: "FAM-2026-002",
    phone: "+970 59 800 1002",
    emergencyPhone: "+970 59 800 2002",
    originalAddress: address(GazaGovernorate.GAZA, "Gaza City", "Al-Shuja'iyya", "Residential lane near the old market", "Local clinic"),
    currentAddress: address(GazaGovernorate.RAFAH, "Rafah", "Al-Mawasi", "Tent area, western access road", "Water distribution point"),
    members: [
      { ...male("Hassan Abu Rami", 72, Relationship.HEAD), maritalStatus: MaritalStatus.MARRIED, hasChronicDisease: true, diseaseName: "Hypertension" },
      { ...female("Salma Abu Rami", 68, Relationship.SPOUSE), maritalStatus: MaritalStatus.MARRIED, hasDisability: true, disabilityType: "Limited mobility" },
    ],
    housingType: HousingType.TENT,
    displaced: true,
    registeredInCamp: true,
    hasElectricity: false,
    hasInternet: false,
    assessmentNotes: "Elderly couple displaced from Gaza City; household requires mobility and chronic-care support.",
  },
  {
    publicId: "FAM-2026-003",
    phone: "+970 59 800 1003",
    emergencyPhone: "+970 59 800 2003",
    originalAddress: address(GazaGovernorate.GAZA, "Gaza City", "Tal al-Hawa", "Residential street near the university district", "Primary health centre"),
    currentAddress: address(GazaGovernorate.RAFAH, "Rafah", "Al-Junaina", "Shared shelter compound", "Neighbourhood committee"),
    members: [
      { ...male("Yazan Nasser", 27, Relationship.HEAD, 400), maritalStatus: MaritalStatus.MARRIED },
      { ...female("Dima Nasser", 25, Relationship.SPOUSE), maritalStatus: MaritalStatus.MARRIED },
    ],
    housingType: HousingType.HOSTING,
    displaced: true,
    registeredInCamp: false,
    hasElectricity: true,
    hasInternet: false,
    assessmentNotes: "Young couple staying with relatives after leaving their Gaza City home.",
  },
  {
    publicId: "FAM-2026-004",
    phone: "+970 59 800 1004",
    emergencyPhone: "+970 59 800 2004",
    originalAddress: address(GazaGovernorate.GAZA, "Gaza City", "Rimal", "Street near the public garden", "Former neighbourhood pharmacy"),
    currentAddress: address(GazaGovernorate.RAFAH, "Rafah", "Al-Mawasi", "Last registered local address; household currently outside Gaza", "Former community centre"),
    members: [
      { ...female("Ruba Saleh", 44, Relationship.HEAD, 0), isBasedInGaza: false, maritalStatus: MaritalStatus.WIDOWED },
      { ...male("Omar Saleh", 19, Relationship.SON), isBasedInGaza: false, educationLevel: EducationLevel.BACHELOR, educationMajor: "Computer Science", educationFees: 900, employmentStatus: EmploymentStatus.STUDENT },
      { ...female("Lina Saleh", 15, Relationship.DAUGHTER), isBasedInGaza: false, educationLevel: EducationLevel.SECONDARY, educationFees: null, employmentStatus: EmploymentStatus.STUDENT },
    ],
    housingType: HousingType.HOSTING,
    displaced: true,
    registeredInCamp: false,
    hasElectricity: true,
    hasInternet: true,
    assessmentNotes: "All household members are currently outside Gaza. Address fields retain the household's last registered Gaza address; member location flags record current location.",
  },
  {
    publicId: "FAM-2026-005",
    phone: "+970 59 800 1005",
    emergencyPhone: "+970 59 800 2005",
    originalAddress: address(GazaGovernorate.NORTH_GAZA, "Beit Lahia", "Al-Atatra", "Lane beside the municipal service road", "Former local school"),
    currentAddress: address(GazaGovernorate.RAFAH, "Rafah", "Al-Mawasi", "Temporary shelter row 12", "Water collection point"),
    members: [
      { ...female("Salwa Hamdan", 67, Relationship.HEAD), maritalStatus: MaritalStatus.WIDOWED, hasChronicDisease: true, diseaseName: "Heart disease" },
      child("Nour Hamdan", 15, Gender.FEMALE, Relationship.DAUGHTER, { isOrphan: true, educationFees: 250 }),
      child("Khaled Hamdan", 11, Gender.MALE, Relationship.SON, { isOrphan: true, educationFees: null }),
      child("Mira Hamdan", 7, Gender.FEMALE, Relationship.DAUGHTER, { isOrphan: true, hasDisability: true, disabilityType: "Hearing impairment" }),
    ],
    housingType: HousingType.TOTALLY_DESTROYED,
    displaced: true,
    registeredInCamp: true,
    hasElectricity: false,
    hasInternet: false,
    assessmentNotes: "Grandmother is the sole caregiver; all children in the household are recorded as orphans. Original home was destroyed.",
  },
  {
    publicId: "FAM-2026-006",
    phone: "+970 59 800 1006",
    emergencyPhone: "+970 59 800 2006",
    originalAddress: address(GazaGovernorate.GAZA, "Gaza City", "Al-Tuffah", "Residential lane near the clinic", "Local mosque"),
    currentAddress: address(GazaGovernorate.RAFAH, "Rafah", "Al-Shaboura", "Shared apartment, upper floor", "Community kitchen"),
    members: [
      { ...male("Fadi Khalaf", 36, Relationship.HEAD, 250), maritalStatus: MaritalStatus.MARRIED },
      { ...female("Hiba Khalaf", 33, Relationship.SPOUSE), maritalStatus: MaritalStatus.MARRIED, hasChronicDisease: true, diseaseName: "Asthma" },
      child("Tala Khalaf", 10, Gender.FEMALE, Relationship.DAUGHTER, { educationFees: 300 }),
      child("Adam Khalaf", 5, Gender.MALE, Relationship.SON),
    ],
    housingType: HousingType.HOSTING,
    displaced: true,
    registeredInCamp: false,
    hasElectricity: true,
    hasInternet: false,
    assessmentNotes: "Family of four sharing rented accommodation with relatives; school costs are partially unmet.",
  },
  {
    publicId: "FAM-2026-007",
    phone: "+970 59 800 1007",
    emergencyPhone: "+970 59 800 2007",
    originalAddress: address(GazaGovernorate.NORTH_GAZA, "Jabalia", "Jabalia Camp", "Lane near the community clinic", "Former grocery cooperative"),
    currentAddress: address(GazaGovernorate.RAFAH, "Rafah", "Al-Mawasi", "Tent shelter near the service road", "Mobile medical point"),
    members: [
      { ...male("Mahmoud Zaqout", 40, Relationship.HEAD), maritalStatus: MaritalStatus.MARRIED },
      { ...female("Rana Zaqout", 37, Relationship.SPOUSE), maritalStatus: MaritalStatus.MARRIED },
      child("Sami Zaqout", 13, Gender.MALE, Relationship.SON, { educationFees: 180 }),
      child("Aya Zaqout", 9, Gender.FEMALE, Relationship.DAUGHTER),
      child("Yousef Zaqout", 3, Gender.MALE, Relationship.SON),
    ],
    housingType: HousingType.TENT,
    displaced: true,
    registeredInCamp: true,
    hasElectricity: false,
    hasInternet: false,
    assessmentNotes: "Five-person household displaced from northern Gaza and living in a family tent.",
  },
  {
    publicId: "FAM-2026-008",
    phone: "+970 59 800 1008",
    emergencyPhone: "+970 59 800 2008",
    originalAddress: address(GazaGovernorate.GAZA, "Gaza City", "Al-Zaytoun", "Residential lane near the market", "Former health post"),
    currentAddress: address(GazaGovernorate.RAFAH, "Rafah", "Al-Junaina", "Shelter room behind the community hall", "Relief registration desk"),
    members: [
      { ...female("Abeer Darwish", 34, Relationship.HEAD, 200), maritalStatus: MaritalStatus.DIVORCED },
      child("Sahar Darwish", 14, Gender.FEMALE, Relationship.DAUGHTER, { educationFees: 350 }),
      child("Amir Darwish", 12, Gender.MALE, Relationship.SON, { educationFees: null }),
      child("Maya Darwish", 8, Gender.FEMALE, Relationship.DAUGHTER),
      child("Bilal Darwish", 4, Gender.MALE, Relationship.SON),
      child("Jana Darwish", 1, Gender.FEMALE, Relationship.DAUGHTER),
    ],
    housingType: HousingType.TENT,
    displaced: true,
    registeredInCamp: true,
    hasElectricity: false,
    hasInternet: false,
    assessmentNotes: "Single-parent household with five dependent children; the family is requesting housing follow-up.",
  },
  {
    publicId: "FAM-2026-009",
    phone: "+970 59 800 1009",
    emergencyPhone: "+970 59 800 2009",
    originalAddress: address(GazaGovernorate.NORTH_GAZA, "Beit Hanoun", "Town centre", "Residential lane near the old clinic", "Former municipal water point"),
    currentAddress: address(GazaGovernorate.RAFAH, "Rafah", "Al-Mawasi", "Tent shelter section 8", "Field distribution point"),
    members: [
      { ...male("Abdul Karim Baraka", 71, Relationship.HEAD), maritalStatus: MaritalStatus.MARRIED },
      { ...female("Fatima Baraka", 66, Relationship.SPOUSE), maritalStatus: MaritalStatus.MARRIED, hasChronicDisease: true, diseaseName: "Hypertension" },
      { ...male("Nabil Baraka", 39, Relationship.SON, 300), maritalStatus: MaritalStatus.MARRIED },
      { ...female("Maha Baraka", 35, Relationship.SPOUSE), maritalStatus: MaritalStatus.MARRIED },
      child("Tamer Baraka", 12, Gender.MALE, Relationship.SON, { educationFees: 200 }),
      child("Lama Baraka", 8, Gender.FEMALE, Relationship.DAUGHTER),
      child("Rami Baraka", 2, Gender.MALE, Relationship.SON),
    ],
    housingType: HousingType.TENT,
    displaced: true,
    registeredInCamp: true,
    hasElectricity: false,
    hasInternet: false,
    assessmentNotes: "Three generations are sharing one temporary shelter; older adults need regular medication.",
  },
  {
    publicId: "FAM-2026-010",
    phone: "+970 59 800 1010",
    emergencyPhone: "+970 59 800 2010",
    originalAddress: address(GazaGovernorate.GAZA, "Gaza City", "Al-Sabra", "Street near the former community centre", "Local health clinic"),
    currentAddress: address(GazaGovernorate.RAFAH, "Rafah", "Al-Mawasi", "Shelter row 20", "Aid information tent"),
    members: [
      { ...female("Rana Shurrab", 43, Relationship.HEAD), maritalStatus: MaritalStatus.WIDOWED, hasChronicDisease: true, diseaseName: "Chronic kidney disease" },
      child("Ola Shurrab", 17, Gender.FEMALE, Relationship.DAUGHTER, { isOrphan: true, educationFees: 400 }),
      child("Kareem Shurrab", 15, Gender.MALE, Relationship.SON, { isOrphan: true, educationFees: null }),
      child("Hala Shurrab", 12, Gender.FEMALE, Relationship.DAUGHTER, { isOrphan: true }),
      child("Tariq Shurrab", 9, Gender.MALE, Relationship.SON, { isOrphan: true }),
      child("Layan Shurrab", 6, Gender.FEMALE, Relationship.DAUGHTER, { isOrphan: true }),
      child("Bashar Shurrab", 2, Gender.MALE, Relationship.SON, { isOrphan: true }),
    ],
    housingType: HousingType.TOTALLY_DESTROYED,
    displaced: true,
    registeredInCamp: true,
    hasElectricity: false,
    hasInternet: false,
    assessmentNotes: "Widowed caregiver supports six orphaned children; the original family home was assessed as totally destroyed.",
  },
  {
    publicId: "FAM-2026-011",
    phone: "+970 59 800 1011",
    emergencyPhone: "+970 59 800 2011",
    originalAddress: address(GazaGovernorate.NORTH_GAZA, "Jabalia", "Al-Faluja", "Residential street near the former school", "Local bakery"),
    currentAddress: address(GazaGovernorate.DEIR_AL_BALAH, "Deir al-Balah", "Al-Bassma", "Shared home near the service road", "Community clinic"),
    members: [
      { ...male("Salah Al-Khatib", 46, Relationship.HEAD, 450), maritalStatus: MaritalStatus.MARRIED },
      { ...female("Nadia Al-Khatib", 42, Relationship.SPOUSE), maritalStatus: MaritalStatus.MARRIED },
      child("Razan Al-Khatib", 21, Gender.FEMALE, Relationship.DAUGHTER, { educationLevel: EducationLevel.BACHELOR, educationMajor: "Software Engineering", educationFees: 1200 }),
      child("Khalil Al-Khatib", 18, Gender.MALE, Relationship.SON, { educationLevel: EducationLevel.BACHELOR, educationMajor: "Medicine", educationFees: 1600 }),
      child("Ruba Al-Khatib", 16, Gender.FEMALE, Relationship.DAUGHTER, { educationFees: 500 }),
      child("Saeed Al-Khatib", 13, Gender.MALE, Relationship.SON, { educationFees: null }),
      child("Mariam Al-Khatib", 9, Gender.FEMALE, Relationship.DAUGHTER),
      child("Majd Al-Khatib", 5, Gender.MALE, Relationship.SON),
      child("Joud Al-Khatib", 1, Gender.FEMALE, Relationship.DAUGHTER),
    ],
    housingType: HousingType.RENT,
    displaced: true,
    registeredInCamp: false,
    hasElectricity: true,
    hasInternet: true,
    rentCost: 350,
    assessmentNotes: "Nine-person household displaced from Jabalia and renting temporary accommodation; includes university students with tuition needs.",
  },
  {
    publicId: "FAM-2026-012",
    phone: "+970 59 800 1012",
    emergencyPhone: "+970 59 800 2012",
    originalAddress: address(GazaGovernorate.GAZA, "Gaza City", "Al-Nasr", "Street near the former health centre", "Community park"),
    currentAddress: address(GazaGovernorate.RAFAH, "Rafah", "Al-Shaboura", "Shared apartment near the market", "Local pharmacy"),
    members: [
      { ...male("Khaled Matar", 32, Relationship.HEAD, 300), maritalStatus: MaritalStatus.MARRIED },
      { ...female("Noor Matar", 29, Relationship.SPOUSE), maritalStatus: MaritalStatus.MARRIED },
      child("Razan Matar", 6, Gender.FEMALE, Relationship.DAUGHTER, { educationFees: 180 }),
      child("Yara Matar", 1, Gender.FEMALE, Relationship.DAUGHTER),
    ],
    housingType: HousingType.HOSTING,
    displaced: true,
    registeredInCamp: false,
    hasElectricity: true,
    hasInternet: false,
    assessmentNotes: "Newborn has been included in the household record following an approved family update request.",
  },
  {
    publicId: "FAM-2026-013",
    phone: "+970 59 800 1013",
    emergencyPhone: "+970 59 800 2013",
    originalAddress: address(GazaGovernorate.NORTH_GAZA, "Beit Lahia", "Al-Manshiya", "Residential lane near the former school", "Local water point"),
    currentAddress: address(GazaGovernorate.RAFAH, "Rafah", "Al-Mawasi", "Temporary shelter section 14", "Family registration desk"),
    members: [
      { ...male("Wael Nassar", 36, Relationship.HEAD, 150), maritalStatus: MaritalStatus.MARRIED },
      { ...female("Samar Nassar", 32, Relationship.SPOUSE), maritalStatus: MaritalStatus.MARRIED },
      child("Tala Nassar", 11, Gender.FEMALE, Relationship.DAUGHTER, { educationFees: 220 }),
      child("Amin Nassar", 8, Gender.MALE, Relationship.SON),
      child("Dana Nassar", 3, Gender.FEMALE, Relationship.DAUGHTER),
    ],
    housingType: HousingType.TENT,
    displaced: true,
    registeredInCamp: true,
    hasElectricity: false,
    hasInternet: false,
    assessmentNotes: "Provisional family record attached to a pending request to register a newly displaced household.",
    pendingRegistration: true,
  },
  {
    publicId: "FAM-2026-014",
    phone: "+970 59 800 1014",
    emergencyPhone: "+970 59 800 2014",
    originalAddress: address(GazaGovernorate.GAZA, "Gaza City", "Al-Daraj", "Residential lane near the former market", "Local clinic"),
    currentAddress: address(GazaGovernorate.RAFAH, "Rafah", "Al-Mawasi", "Temporary shelter section 17", "Community aid tent"),
    members: [
      { ...female("Hanan Qudaih", 39, Relationship.HEAD, 100), maritalStatus: MaritalStatus.WIDOWED },
      { ...male("Baraa Qudaih", 16, Relationship.SON), employmentStatus: EmploymentStatus.STUDENT, educationLevel: EducationLevel.SECONDARY, educationFees: 300, hasDisability: true, disabilityType: "Visual impairment" },
      child("Saja Qudaih", 13, Gender.FEMALE, Relationship.DAUGHTER, { educationFees: null }),
      child("Nour Qudaih", 10, Gender.FEMALE, Relationship.DAUGHTER, { hasChronicDisease: true, diseaseName: "Asthma" }),
      child("Omar Qudaih", 6, Gender.MALE, Relationship.SON),
      child("Lana Qudaih", 2, Gender.FEMALE, Relationship.DAUGHTER),
    ],
    housingType: HousingType.TENT,
    displaced: true,
    registeredInCamp: true,
    hasElectricity: false,
    hasInternet: false,
    assessmentNotes: "Provisional family record attached to a pending registration request; household includes a member with a visual impairment.",
    pendingRegistration: true,
  },
];

const distributionBranchByFamilyPublicId = new Map<string, string>([
  ["FAM-2026-001", "Deir al-Balah Branch"],
  ["FAM-2026-002", "Khan Younis Branch"],
  ["FAM-2026-003", "Deir al-Balah Branch"],
  ["FAM-2026-004", "Khan Younis Branch"],
  ["FAM-2026-005", "Deir al-Balah Branch"],
  ["FAM-2026-006", "Khan Younis Branch"],
  ["FAM-2026-007", "Deir al-Balah Branch"],
  ["FAM-2026-008", "Khan Younis Branch"],
  ["FAM-2026-009", "Deir al-Balah Branch"],
  ["FAM-2026-010", "Deir al-Balah Branch"],
  ["FAM-2026-011", "Khan Younis Branch"],
  ["FAM-2026-012", "Khan Younis Branch"],
  ["FAM-2026-013", "Deir al-Balah Branch"],
  ["FAM-2026-014", "Khan Younis Branch"],
]);

const requestSeeds: RequestSeed[] = [
  {
    familyPublicId: "FAM-2026-013",
    title: "Register New Family",
    beforeData: {},
    afterData: { publicId: "FAM-2026-013", householdSize: 5, currentGovernorate: "RAFAH" },
    status: FamilyRequestStatus.PENDING,
    justification: "Newly displaced household awaiting verification and registration.",
  },
  {
    familyPublicId: "FAM-2026-014",
    title: "Register New Family",
    beforeData: {},
    afterData: { publicId: "FAM-2026-014", householdSize: 6, currentGovernorate: "RAFAH" },
    status: FamilyRequestStatus.PENDING,
    justification: "Newly displaced household awaiting verification and registration.",
  },
  {
    familyPublicId: "FAM-2026-001",
    title: "Update Current Address",
    beforeData: { governorate: "GAZA", city: "Gaza City" },
    afterData: { governorate: "RAFAH", city: "Rafah", neighborhood: "Al-Mawasi" },
    status: FamilyRequestStatus.APPROVED,
    justification: "Household relocation was confirmed by the field researcher and is reflected in the current address.",
  },
  {
    familyPublicId: "FAM-2026-012",
    title: "Add Newborn",
    beforeData: { householdSize: 3 },
    afterData: { householdSize: 4, memberName: "Yara Matar", relationship: "DAUGHTER" },
    status: FamilyRequestStatus.APPROVED,
    justification: "Birth was verified; the newborn is included in the family member list.",
  },
  {
    familyPublicId: "FAM-2026-005",
    title: "Change Housing Status",
    beforeData: { housingType: "TENT" },
    afterData: { housingType: "TOTALLY_DESTROYED" },
    status: FamilyRequestStatus.APPROVED,
    justification: "Field assessment confirmed that the original home was totally destroyed.",
  },
  {
    familyPublicId: "FAM-2026-011",
    title: "Add University Student",
    beforeData: { universityStudents: 1 },
    afterData: { universityStudents: 2, memberNames: ["Razan Al-Khatib", "Khalil Al-Khatib"] },
    status: FamilyRequestStatus.APPROVED,
    justification: "University enrolment was verified and is represented in the family member records.",
  },
  {
    familyPublicId: "FAM-2026-002",
    title: "Update Emergency Contact",
    beforeData: { emergencyPhone: null },
    afterData: { emergencyPhone: "+970 59 800 2002" },
    status: FamilyRequestStatus.PENDING,
    justification: "Researcher requested confirmation of the household's updated emergency contact.",
  },
  {
    familyPublicId: "FAM-2026-008",
    title: "Request Housing Assistance",
    beforeData: { housingType: "TENT" },
    afterData: { requestedSupport: "Alternative temporary accommodation" },
    status: FamilyRequestStatus.PENDING,
    justification: "Single-parent household requests review for safer temporary accommodation.",
  },
];

const includedFamily = {
  originalAddress: true,
  currentAddress: true,
  branch: { select: { id: true, name: true } },
  members: true,
  assessment: true,
} satisfies Prisma.FamilyInclude;

const fixedVerificationDate = new Date("2026-11-15T12:00:00.000Z");
const fixedRequestReviewDate = new Date("2026-11-20T12:00:00.000Z");

export async function seedFamilies(prisma: PrismaClient) {
  console.log("  -> Seeding Families...");

  const [branches, researcher, admin] = await Promise.all([
    prisma.branch.findMany({
      where: {
        name: { in: [...new Set(distributionBranchByFamilyPublicId.values())] },
        isActive: true,
      },
    }),
    prisma.user.findUnique({ where: { email: "res1@takaful.org" } }),
    prisma.user.findUnique({ where: { email: "admin@takaful.org" } }),
  ]);

  const branchMap = new Map(branches.map((branch) => [branch.name, branch]));
  for (const branchName of new Set(distributionBranchByFamilyPublicId.values())) {
    if (!branchMap.has(branchName)) {
      throw new Error(`Active branch "${branchName}" not found. Run seedBranches first.`);
    }
  }
  if (!researcher?.isActive || researcher.role !== UserRole.FIELD_RESEARCHER) {
    throw new Error('Active field researcher "res1@takaful.org" not found. Run seedUsers first.');
  }
  if (!admin?.isActive || admin.role !== UserRole.ADMIN) {
    throw new Error('Active administrator "admin@takaful.org" not found. Run seedUsers first.');
  }

  const passwordHash = await hashPassword("Family@2026!");
  const familyIds = new Map<string, bigint>();

  await prisma.$transaction(async (tx) => {
    for (const [familyIndex, familySeed] of familySeeds.entries()) {
      const branchName = distributionBranchByFamilyPublicId.get(familySeed.publicId);
      const familyBranch = branchName ? branchMap.get(branchName) : undefined;
      if (!familyBranch) {
        throw new Error(`Distribution branch for family "${familySeed.publicId}" was not fetched.`);
      }

      const existing = await tx.family.findUnique({
        where: { publicId: familySeed.publicId },
        include: includedFamily,
      });

      const created = await tx.family.upsert({
        where: { publicId: familySeed.publicId },
        update: { branchId: familyBranch.id },
        create: {
          publicId: familySeed.publicId,
          passwordHash,
          mustChangePassword: true,
          primaryPhone: familySeed.phone,
          emergencyPhone: familySeed.emergencyPhone,
          status: FamilyStatus.PENDING,
          branch: { connect: { id: familyBranch.id } },
          createdBy: { connect: { id: researcher.id } },
          originalAddress: { create: familySeed.originalAddress },
          currentAddress: { create: familySeed.currentAddress },
          members: {
            create: familySeed.members.map((member, memberIndex) => ({
              nationalId: String(800_000_000 + (familyIndex + 1) * 100 + memberIndex + 1),
              fullName: member.name,
              gender: member.gender,
              birthDate: new Date(Date.UTC(2026 - member.age, 5, 15)),
              relationship: member.relationship,
              educationLevel: member.educationLevel,
              educationMajor: member.educationMajor,
              educationFees: member.educationFees,
              employmentStatus: member.employmentStatus,
              monthlyIncome: member.income ?? 0,
              hasDisability: member.hasDisability ?? false,
              disabilityType: member.disabilityType,
              hasChronicDisease: member.hasChronicDisease ?? false,
              diseaseName: member.diseaseName,
              maritalStatus: member.maritalStatus,
              isOrphan: member.isOrphan ?? false,
              isBasedInGaza: member.isBasedInGaza ?? true,
              createdBy: { connect: { id: researcher.id } },
            })),
          },
          assessment: {
            create: {
              assessedBy: { connect: { id: researcher.id } },
              monthlyFamilyIncome: familySeed.members.reduce((total, member) => total + (member.income ?? 0), 0),
              rentCost: familySeed.rentCost,
              housingType: familySeed.housingType,
              isDisplaced: familySeed.displaced,
              isRegisteredInCamp: familySeed.registeredInCamp,
              hasElectricity: familySeed.hasElectricity,
              hasInternet: familySeed.hasInternet,
              notes: familySeed.assessmentNotes,
              assessedAt: fixedVerificationDate,
            },
          },
        },
        include: includedFamily,
      });
      familyIds.set(familySeed.publicId, created.id);

      if (!existing) {
        await recordAudit({
          userId: researcher.id,
          principalType: PrincipalType.USER,
          action: AuditAction.CREATE,
          entityType: AuditEntityType.FAMILY,
          entityId: created.id,
          branchId: created.branchId,
          newValues: created,
        }, tx);

        if (!familySeed.pendingRegistration) {
          const verified = await tx.family.update({
            where: { id: created.id },
            data: {
              status: FamilyStatus.VERIFIED,
              verifiedBy: { connect: { id: admin.id } },
              verifiedAt: fixedVerificationDate,
            },
            include: includedFamily,
          });
          await recordAudit({
            userId: admin.id,
            principalType: PrincipalType.USER,
            action: AuditAction.VERIFY,
            entityType: AuditEntityType.FAMILY,
            entityId: verified.id,
            branchId: verified.branchId,
            oldValues: created,
            newValues: verified,
          }, tx);
        }
      } else {
        if (existing.branchId !== familyBranch.id) {
          await recordAudit({
            userId: admin.id,
            principalType: PrincipalType.USER,
            action: AuditAction.UPDATE,
            entityType: AuditEntityType.FAMILY,
            entityId: created.id,
            branchId: created.branchId,
            oldValues: existing,
            newValues: created,
          }, tx);
        } else {
          const existingAudit = await tx.auditLog.findFirst({
            where: { entityType: AuditEntityType.FAMILY, entityId: created.id },
            select: { id: true },
          });
          if (!existingAudit) {
            await recordAudit({
              userId: researcher.id,
              principalType: PrincipalType.USER,
              action: AuditAction.CREATE,
              entityType: AuditEntityType.FAMILY,
              entityId: created.id,
              branchId: created.branchId,
              newValues: created,
            }, tx);
          }
        }
      }
    }

    for (const requestSeed of requestSeeds) {
      const familyId = familyIds.get(requestSeed.familyPublicId);
      if (familyId === undefined) {
        throw new Error(`Seed family "${requestSeed.familyPublicId}" was not created.`);
      }

      const existing = await tx.familyRequest.findFirst({
        where: { familyId, title: requestSeed.title },
      });
      const requestFamily = await tx.family.findUniqueOrThrow({
        where: { id: familyId },
        select: { branchId: true },
      });
      if (existing) {
        const existingAudit = await tx.auditLog.findFirst({
          where: { entityType: AuditEntityType.FAMILY_REQUEST, entityId: existing.id },
          select: { id: true },
        });
        if (!existingAudit) {
          await recordAudit({
            userId: researcher.id,
            principalType: PrincipalType.USER,
            action: AuditAction.CREATE,
            entityType: AuditEntityType.FAMILY_REQUEST,
            entityId: existing.id,
            branchId: requestFamily.branchId,
            newValues: existing,
          }, tx);
        }
        continue;
      }

      const request = await tx.familyRequest.create({
        data: {
          title: requestSeed.title,
          beforeData: requestSeed.beforeData,
          afterData: requestSeed.afterData,
          justification: requestSeed.justification,
          status: requestSeed.status,
          family: { connect: { id: familyId } },
          ...(requestSeed.status === FamilyRequestStatus.APPROVED && {
            reviewedBy: { connect: { id: admin.id } },
            reviewedAt: fixedRequestReviewDate,
          }),
        },
      });
      await recordAudit({
        userId: researcher.id,
        principalType: PrincipalType.USER,
        action: AuditAction.CREATE,
        entityType: AuditEntityType.FAMILY_REQUEST,
        entityId: request.id,
        branchId: requestFamily.branchId,
        newValues: request,
      }, tx);
    }
  });

  console.log(`✅ Families seeded successfully (${familySeeds.length} families, ${requestSeeds.length} requests).`);
}
