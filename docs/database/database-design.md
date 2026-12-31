# Takaful NGO Management System - Database Schema Reference

This reference documents the Prisma models, mapped PostgreSQL tables, enums, relations, and constraints in [`schema.prisma`](../../prisma/schema.prisma). The Prisma schema is the source of truth; table and column names below follow its `@@map` and `@map` attributes.

## Contents

- [Table Inventory by Module](#table-inventory-by-module)
- [3.2 Relationships (Text Form)](#32-relationships-text-form)
- [3.3 Tree View of Entities](#33-tree-view-of-entities)
- [3.4 Enumerations](#34-enumerations)
- [3.6 Table Definitions](#36-table-definitions)
- [3.7 Consistency Rules (Prisma-Enforced)](#37-consistency-rules-prisma-enforced)
- [3.8 Recommended Indexes (from Prisma schema)](#38-recommended-indexes-from-prisma-schema)

## Table Inventory by Module

The table count is derived from the 40 Prisma models and their `@@map` declarations.

### Identity & Access (4)

- `branches`
- `users`
- `audit_logs`
- `verification_tokens`

### Beneficiary (5)

- `addresses`
- `families`
- `family_members`
- `family_assessments`
- `family_requests`

### Volunteer (2)

- `volunteers`
- `volunteer_assignments`

### Catalog (2)

- `categories`
- `items`

### Parcel (2)

- `parcel_templates`
- `parcel_items`

### Inventory & Inventory Transactions (6)

- `inventories`
- `inventory_items`
- `inventory_parcels`
- `inventory_transactions`
- `inventory_transaction_items`
- `inventory_transaction_parcels`

### Project (6)

- `projects`
- `project_parcels`
- `project_parcel_allocations`
- `project_monetary_aids`
- `project_funds`
- `project_expenses`

### Distribution (3)

- `distributions`
- `family_received_parcels`
- `family_received_monetaries`

### Donation (6)

- `donors`
- `donor_accounts`
- `donations`
- `donation_monetaries`
- `donation_items`
- `donation_parcels`

### Financial (5)

- `financial_accounts`
- `financial_transactions`
- `expenses`
- `user_salaries`
- `salary_payments`

**Total: 41 tables**

## 3.2 Relationships (Text Form)

Relations listed here are Prisma relations. A similarly named scalar identifier without an `@relation` is not a database foreign key.

### Identity & Access

- `branches` has one-to-many relations with `families`, `inventories`, and `distributions`; `users.branchId` is optional, so a branch may have many users and each user may have zero or one branch.
- `users` are related to created and verified families, created family members, assessed families, reviewed family requests and volunteers, assigned volunteer assignments, created inventories and parcel templates, created or managed projects, distributions, financial transactions, project expenses, expenses, salary records, and salary payments. Optional relations include family verification, family-request review, volunteer review, and project management.
- `users.email_verified_at` supports email verification. USER and DONOR accounts have a numeric `session_version` counter, initialized to `0`, for immediate access-token invalidation.
- `verification_tokens` is a shared USER/DONOR token model. It stores only a SHA-256 token hash, never the raw token, and belongs to exactly one principal through a PostgreSQL CHECK constraint. `purpose` separates password reset from email verification.
- Password-reset tokens expire after 15 minutes; email-verification tokens expire after 24 hours. `used_at` is the consumption marker, and issuing a token invalidates previously unused tokens of the same principal and purpose.
- Password reset/change and logout increment the account's `session_version`; password reset/change also clear the stored refresh-token hash in the same transaction. User role, branch, and activation changes increment the counter and clear refresh sessions transactionally. USER and DONOR JWTs require a numeric `sessionVersion` matching the database counter. Older USER/DONOR tokens without that claim are rejected. FAMILY JWTs remain unchanged and do not use session versions.
- `audit_logs` has no Prisma relation fields. Its `user_id`, `branch_id`, and `project_id` columns are not declared as foreign keys.

### Beneficiary

- `addresses` relate to `families` through separate original-address and current-address relations.
- `families` have many `family_members`, `family_requests`, `family_received_parcels`, and `family_received_monetaries`; a family has zero or one `family_assessments` row because `family_assessments.family_id` is unique.

### Volunteer

- `volunteers` have many `volunteer_assignments` and may be linked to many `project_expenses`.
- `volunteer_assignments` connect one volunteer and one project, and record the assigning user. A volunteer/project pair is unique.

### Catalog and Parcel

- `categories` have many `items`.
- `items` connect to inventories, parcel templates, inventory transactions, and donations through `inventory_items`, `parcel_items`, `inventory_transaction_items`, and `donation_items` respectively.
- `parcel_templates` connect to inventories, projects, inventory transactions, and donations through `inventory_parcels`, `project_parcels`, `inventory_transaction_parcels`, and `donation_parcels` respectively.

### Inventory

- `inventories` belong to a branch and connect to items and parcel templates through inventory junction tables. They may also be the source or destination of inventory transactions.
- `inventory_transactions` may reference a donation, distribution, project, source inventory, and destination inventory; each of those references is optional. Transactions have item and parcel detail rows.

### Project and Distribution

- `projects` have project-parcel rows, project funds, monetary-aid rows, distributions, inventory transactions, donations, and volunteer assignments.
- `project_parcels` connect a project to a parcel template and have inventory-specific `project_parcel_allocations`. Allocations can have family parcel receipts.
- `project_funds` connect a project and financial account; a project/account pair is unique. A fund can have financial transactions, project expenses, and monetary aids.
- `distributions` belong to a branch, project, and distributing user. They group family parcel receipts, family monetary receipts, and inventory transactions.
- `family_received_monetaries` may be linked to one `project_expenses` record; the unique nullable foreign key enforces at most one expense per receipt.

### Donation

- `donors` have many donations and donor accounts. A donor account may be used by many `donation_monetaries`.
- `donations` may optionally designate a project and have optional monetary detail plus item and parcel details. They may also be linked to one financial transaction and to inventory transactions.

### Financial

- `financial_accounts` relate to source and destination financial transactions, project funds, expenses, and salary payments.
- `financial_transactions` may reference an expense, donation, project fund, project expense, salary payment, source account, and destination account. The source-record links are optional; unique constraints are declared on expense, donation, project-expense, and salary-payment references.
- `user_salaries` belong to a user and a creating user; each salary may have many salary payments. A salary payment is unique per salary/month/year and may optionally reference a financial account.

## 3.3 Tree View of Entities

The following groups mirror the module ordering used in this reference; cross-module foreign keys are detailed above.

- **Identity & Access**
  - `branches`
  - `users`
  - `audit_logs`
- **Beneficiary**
  - `addresses`
  - `families`
  - `family_members`
  - `family_assessments`
  - `family_requests`
- **Volunteer**
  - `volunteers`
  - `volunteer_assignments`
- **Catalog**
  - `categories`
  - `items`
- **Parcel**
  - `parcel_templates`
  - `parcel_items`
- **Inventory & Inventory Transactions**
  - `inventories`
  - `inventory_items`
  - `inventory_parcels`
  - `inventory_transactions`
  - `inventory_transaction_items`
  - `inventory_transaction_parcels`
- **Project**
  - `projects`
  - `project_parcels`
  - `project_parcel_allocations`
  - `project_monetary_aids`
  - `project_funds`
  - `project_expenses`
- **Distribution**
  - `distributions`
  - `family_received_parcels`
  - `family_received_monetaries`
- **Donation**
  - `donors`
  - `donor_accounts`
  - `donations`
  - `donation_monetaries`
  - `donation_items`
  - `donation_parcels`
- **Financial**
  - `financial_accounts`
  - `financial_transactions`
  - `expenses`
  - `user_salaries`
  - `salary_payments`

## 3.4 Enumerations

Enum names, values, and mapped PostgreSQL enum names are copied from Prisma. Enums without an `@@map` use their Prisma enum name.

### Identity & Access

#### `GazaGovernorate` (database enum: `GazaGovernorate`)

```prisma
enum GazaGovernorate {
  NORTH_GAZA
  GAZA
  DEIR_AL_BALAH
  KHAN_YOUNIS
  RAFAH
}
```

#### `UserRole` (database enum: `UserRole`)

```prisma
enum UserRole {
  ADMIN
  HR
  BRANCH_MANAGER
  FIELD_RESEARCHER
  INVENTORY_MANAGER
  FINANCE_MANAGER
  PROJECT_MANAGER
  DISTRIBUTOR
}
```

#### `PrincipalType` (database enum: `PrincipalType`)

```prisma
enum PrincipalType {
  USER
  FAMILY
  DONOR
  VOLUNTEER
}
```

#### `AuditAction` (database enum: `AuditAction`)

```prisma
enum AuditAction {
  LOGIN
  LOGIN_FAILED
  LOGOUT
  CHANGE_PASSWORD
  CREATE
  UPDATE
  DELETE
  VERIFY
  REJECT
  APPROVE
  CANCEL
  ARCHIVE
  SUSPEND
  ACTIVATE
  DEACTIVATE
  DISTRIBUTE
  RECEIVE
  TRANSFER
  ADJUSTMENT
  PROCESS
  PAY_SALARY
  EXPENSE
  ASSIGN
}
```

#### `AuditEntityType` (database enum: `AuditEntityType`)

```prisma
enum AuditEntityType {
  USER
  BRANCH
  FAMILY
  FAMILY_MEMBER
  FAMILY_REQUEST
  CATEGORY
  ITEM
  INVENTORY
  INVENTORY_TRANSACTION
  PARCEL
  PROJECT
  PROJECT_PARCEL_AID
  PROJECT_MONETARY_AID
  MONETARY_DONATION
  PARCEL_DONATION
  ITEM_DONATION
  MONETARY_DISTRIBUTION
  PARCEL_DISTRIBUTION
  DONOR
  DONOR_ACCOUNT
  DONATION
  FINANCIAL_ACCOUNT
  EXPENSE_CATEGORY
  FINANCIAL_TRANSACTION
  SALARY
  EXPENSE
  PROJECT_EXPENSE
  VOLUNTEER
  VOLUNTEER_ASSIGNMENT
}
```

### Beneficiary

#### `FamilyStatus` (database enum: `FamilyStatus`)

```prisma
enum FamilyStatus {
  PENDING
  VERIFIED
  REJECTED
}
```

#### `Gender` (database enum: `Gender`)

```prisma
enum Gender {
  MALE
  FEMALE
}
```

#### `MaritalStatus` (database enum: `MaritalStatus`)

```prisma
enum MaritalStatus {
  SINGLE
  MARRIED
  DIVORCED
  WIDOWED
}
```

#### `Relationship` (database enum: `Relationship`)

```prisma
enum Relationship {
  HEAD
  SPOUSE
  SON
  DAUGHTER
  FATHER
  MOTHER
  BROTHER
  SISTER
  GRANDFATHER
  GRANDMOTHER
  OTHER
}
```

#### `EmploymentStatus` (database enum: `EmploymentStatus`)

```prisma
enum EmploymentStatus {
  EMPLOYED
  UNEMPLOYED
  SELF_EMPLOYED
  STUDENT
  RETIRED
  FREELANCER
  OTHER
}
```

#### `EducationLevel` (database enum: `EducationLevel`)

```prisma
enum EducationLevel {
  NONE
  KINDERGARTEN
  PRIMARY
  PREPARATORY
  SECONDARY
  DIPLOMA
  BACHELOR
  MASTER
  PHD
}
```

#### `HousingType` (database enum: `HousingType`)

```prisma
enum HousingType {
  OWNER
  RENT
  HOSTING
  TENT
  FULL_HOUSE
  PARTIALLY_DESTROYED
  TOTALLY_DESTROYED
}
```

#### `FamilyRequestStatus` (database enum: `FamilyRequestStatus`)

```prisma
enum FamilyRequestStatus {
  PENDING
  APPROVED
  REJECTED
  CANCELLED
}
```

### Volunteer

#### `VolunteerStatus` (database enum: `VolunteerStatus`)

```prisma
enum VolunteerStatus {
  PENDING
  APPROVED
  REJECTED
  CANCELLED
}
```

### Catalog

#### `CategoryType` (database enum: `category`)

```prisma
enum CategoryType {
  FOOD
  CLOTHING
  CLEANING
  BLANKETS
  SHELTER
  SCHOOL
  ELECTRONICS
  MEDICAL
  HOUSING_APPLIANCE
  WATER_SANITATION
  BABY_SUPPLIES

  @@map("category")
}
```

#### `Unit` (database enum: `unit`)

```prisma
enum Unit {
  PIECE
  KILOGRAM
  GRAM
  LITER
  MILLILITER
  BOX
  PACKAGE
  SET
  PAIR
  METER
  ROLL
  CARTON
  BAG

  @@map("unit")
}
```

### Parcel

#### `ParcelTemplateStatus` (database enum: `parcel_template_status`)

```prisma
enum ParcelTemplateStatus {
  DRAFT
  ACTIVE
  ARCHIVED

  @@map("parcel_template_status")
}
```

### Inventory & Inventory Transactions

#### `InventoryTransactionType` (database enum: `InventoryTransactionType`)

```prisma
enum InventoryTransactionType {
  DONATION
  TRANSFER
  PROJECT_ALLOCATION
  ADJUSTMENT
  DISTRIBUTION
  PACKING
}
```

### Project

#### `ProjectStatus` (database enum: `ProjectStatus`)

```prisma
enum ProjectStatus {
  DRAFT
  ACTIVE
  COMPLETED
  CANCELLED
}
```

#### `ProjectParcelStatus` (database enum: `ProjectParcelStatus`)

```prisma
enum ProjectParcelStatus {
  PENDING
  ACTIVE
  COMPLETED
  CANCELLED
}
```

#### `ProjectMonetaryAidStatus` (database enum: `ProjectMonetaryAidStatus`)

```prisma
enum ProjectMonetaryAidStatus {
  PENDING
  ACTIVE
  COMPLETED
  CANCELLED
}
```

#### `ProjectExpenseCategory` (database enum: `ProjectExpenseCategory`)

```prisma
enum ProjectExpenseCategory {
  DIRECT_AID
  PROCUREMENT
  LOGISTICS
  OPERATIONS
  VOLUNTEERS
  EMERGENCY
  OTHER
}
```

### Donation

#### `DonorType` (database enum: `DonorType`)

```prisma
enum DonorType {
  INDIVIDUAL
  ORGANIZATION
  COMPANY
  NGO
  GOVERNMENT
}
```

#### `DonorAccountStatus` (database enum: `DonorAccountStatus`)

```prisma
enum DonorAccountStatus {
  ACTIVE
  SUSPENDED
  CLOSED
}
```

#### `DonationStatus` (database enum: `DonationStatus`)

```prisma
enum DonationStatus {
  PENDING
  PARTIAL
  COMPLETED
  CANCELLED
}
```

#### `DonationDetailStatus` (database enum: `DonationDetailStatus`)

```prisma
enum DonationDetailStatus {
  PENDING
  RECEIVED
  CANCELLED
}
```

### Financial

#### `FinancialTransactionType` (database enum: `FinancialTransactionType`)

```prisma
enum FinancialTransactionType {
  DONATION
  PROJECT_DESIGNATED_DONATION
  ALLOCATION
  EXPENSE
  TRANSFER
  ADJUSTMENT
  PROJECT_EXPENSE
  SALARY
}
```

#### `ExpenseCategoryEnum` (database enum: `ExpenseCategoryEnum`)

```prisma
enum ExpenseCategoryEnum {
  RENT
  UTILITIES
  FUEL
  MAINTENANCE
  SALARIES
  TRANSPORT
  OFFICE_SUPPLIES
  TRAINING
  OTHER
}
```

#### `SalaryStatus` (database enum: `SalaryStatus`)

```prisma
enum SalaryStatus {
  PENDING
  PAID
  CANCELLED
}
```

## 3.6 Table Definitions

The Prisma model blocks below preserve each table's fields, relation declarations, mapped names, defaults, native types, and constraints.

### Identity & Access

#### `branches` - `Branch`

```prisma
model Branch {
  id          BigInt          @id @default(autoincrement())
  name        String          @unique @db.VarChar(150)
  governorate GazaGovernorate
  address     String?         @db.Text
  phone       String?         @db.VarChar(30)
  isActive    Boolean         @default(true) @map("is_active")
  createdAt   DateTime        @default(now()) @map("created_at")
  updatedAt   DateTime        @updatedAt @map("updated_at")

  users         User[]
  families      Family[]
  inventories   Inventory[]
  distributions Distribution[]

  @@map("branches")
}
```

#### `users` - `User`

```prisma
model User {
  id                 BigInt    @id @default(autoincrement())
  branchId           BigInt?   @map("branch_id")
  fullName           String    @map("full_name") @db.VarChar(150)
  email              String    @unique @db.VarChar(255)
  emailVerifiedAt    DateTime? @map("email_verified_at")
  passwordHash       String    @map("password_hash")
  refreshToken       String?   @unique @map("refresh_token")
  sessionVersion     Int       @default(0) @map("session_version")
  role               UserRole
  phone              String?   @db.VarChar(30)
  avatarUrl          String?
  isActive           Boolean   @default(true) @map("is_active")
  mustChangePassword Boolean   @default(false) @map("must_change_password")
  lastLoginAt        DateTime? @map("last_login_at")
  createdAt          DateTime  @default(now()) @map("created_at")
  updatedAt          DateTime  @updatedAt @map("updated_at")

  branch Branch? @relation(fields: [branchId], references: [id])

  // Family module relations
  createdFamilies              Family[]               @relation("FamilyCreatedBy")
  verifiedFamilies             Family[]               @relation("FamilyVerifiedBy")
  createdFamilyMembers         FamilyMember[]         @relation("FamilyMemberCreatedBy")
  assessments                  FamilyAssessment[]     @relation("FamilyAssessedBy")
  reviewedFamilyRequests       FamilyRequest[]        @relation("FamilyRequestReviewedBy")
  reviewedVolunteers           Volunteer[]            @relation("VolunteerReviewedBy")
  assignedVolunteerAssignments VolunteerAssignment[]  @relation("VolunteerAssignedBy")
  // Inventory and parcel relations
  createdInventories           Inventory[]
  createdParcelTemplates       ParcelTemplate[]
  createdProjects              Project[]              @relation("ProjectCreatedBy")
  managedProjects              Project[]              @relation("ProjectManager")
  distributions                Distribution[]
  financialTransactions        FinancialTransaction[]
  createdProjectExpenses       ProjectExpense[]
  inventoryTransactions        InventoryTransaction[]
  createdExpenses              Expense[]              @relation("ExpenseCreatedBy")
  salaryRecords                UserSalary[]           @relation("SalaryUser")
  createdSalaries              UserSalary[]           @relation("SalaryCreatedBy")
  salaryPaymentsCreated        SalaryPayment[]        @relation("PaymentCreatedBy")

  @@index([role])
  @@index([branchId])
  @@map("users")
}
```

#### `audit_logs` - `AuditLog`

> Audit scope identifiers (`userId`, `branchId`, and `projectId`) are scalar fields; the Prisma model defines no relations or foreign keys for them.

```prisma
model AuditLog {
  id            BigInt          @id @default(autoincrement())
  userId        BigInt?         @map("user_id")
  principalType PrincipalType?  @map("principal_type")
  action        AuditAction
  entityType    AuditEntityType @map("entity_type")
  entityId      BigInt?         @map("entity_id")
  branchId      BigInt?         @map("branch_id")
  projectId     BigInt?         @map("project_id")
  oldValues     Json?           @map("old_values")
  newValues     Json?           @map("new_values")
  createdAt     DateTime        @default(now()) @map("created_at")

  @@index([userId])
  @@index([principalType, userId])
  @@index([entityType, entityId])
  @@index([branchId])
  @@index([projectId])
  @@index([action])
  @@index([createdAt])
  @@map("audit_logs")
}
```

### Beneficiary

#### `addresses` - `Address`

```prisma
model Address {
  id                BigInt          @id @default(autoincrement())
  governorate       GazaGovernorate
  city              String          @db.VarChar(100)
  neighborhood      String?         @db.VarChar(200)
  street            String?         @db.VarChar(200)
  nearbyLandmark    String?         @map("nearby_landmark") @db.VarChar(200)
  additionalDetails String?         @map("additional_details") @db.Text

  originalFamilies Family[] @relation("OriginalAddress")
  currentFamilies  Family[] @relation("CurrentAddress")

  @@map("addresses")
}
```

#### `families` - `Family`

```prisma
model Family {
  id                 BigInt       @id @default(autoincrement())
  publicId           String       @unique @map("public_id") @db.VarChar(20)
  branchId           BigInt       @map("branch_id")
  passwordHash       String       @map("password_hash")
  refreshToken       String?      @unique @map("refresh_token")
  mustChangePassword Boolean      @default(false) @map("must_change_password")
  primaryPhone       String       @unique @map("primary_phone") @db.VarChar(30)
  emergencyPhone     String?      @map("emergency_phone") @db.VarChar(30)
  originalAddressId  BigInt       @map("original_address_id")
  currentAddressId   BigInt       @map("current_address_id")
  status             FamilyStatus @default(PENDING)
  createdById        BigInt       @map("created_by")
  verifiedById       BigInt?      @map("verified_by")
  verifiedAt         DateTime?    @map("verified_at")
  createdAt          DateTime     @default(now()) @map("created_at")
  deletedAt          DateTime?    @map("deleted_at")

  branch          Branch  @relation(fields: [branchId], references: [id])
  originalAddress Address @relation("OriginalAddress", fields: [originalAddressId], references: [id])
  currentAddress  Address @relation("CurrentAddress", fields: [currentAddressId], references: [id])
  createdBy       User    @relation("FamilyCreatedBy", fields: [createdById], references: [id])
  verifiedBy      User?   @relation("FamilyVerifiedBy", fields: [verifiedById], references: [id])

  members            FamilyMember[]
  assessment         FamilyAssessment?
  requests           FamilyRequest[]
  receivedParcels    FamilyReceivedParcel[]
  receivedMonetaries FamilyReceivedMonetary[]

  @@index([status])
  @@index([createdById])
  @@index([verifiedById])
  @@index([branchId])
  @@map("families")
}
```

#### `family_members` - `FamilyMember`

```prisma
model FamilyMember {
  id                BigInt           @id @default(autoincrement())
  familyId          BigInt           @map("family_id")
  createdById       BigInt           @map("created_by")
  nationalId        String           @unique @map("national_id") @db.VarChar(20)
  fullName          String           @map("full_name") @db.VarChar(200)
  gender            Gender
  birthDate         DateTime         @map("birth_date")
  phone             String?          @db.VarChar(30)
  relationship      Relationship
  educationLevel    EducationLevel?  @map("education_level")
  educationMajor    String?          @map("education_major") @db.VarChar(200)
  educationFees     Decimal?         @map("education_fees") @db.Decimal(10, 2)
  employmentStatus  EmploymentStatus @default(UNEMPLOYED) @map("employment_status")
  monthlyIncome     Decimal          @default(0) @map("monthly_income") @db.Decimal(10, 2)
  hasDisability     Boolean          @default(false) @map("has_disability")
  disabilityType    String?          @map("disability_type") @db.VarChar(150)
  hasChronicDisease Boolean          @default(false) @map("has_chronic_disease")
  diseaseName       String?          @map("disease_name") @db.VarChar(150)
  maritalStatus     MaritalStatus    @default(SINGLE) @map("marital_status")
  isOrphan          Boolean          @default(false) @map("is_orphan")
  isBasedInGaza     Boolean          @default(true) @map("is_based_in_gaza")
  createdAt         DateTime         @default(now()) @map("created_at")

  family    Family @relation(fields: [familyId], references: [id], onDelete: Cascade)
  createdBy User   @relation("FamilyMemberCreatedBy", fields: [createdById], references: [id])

  @@index([familyId])
  @@index([createdById])
  @@map("family_members")
}
```

#### `family_assessments` - `FamilyAssessment`

> One family can have at most one assessment: `familyId` is unique. This is a current one-to-one record; there is no assessment-history model.

```prisma
model FamilyAssessment {
  id                  BigInt      @id @default(autoincrement())
  familyId            BigInt      @unique @map("family_id")
  assessedById        BigInt      @map("assessed_by")
  monthlyFamilyIncome Decimal     @map("monthly_family_income") @db.Decimal(10, 2)
  rentCost            Decimal?    @map("rent_cost") @db.Decimal(10, 2)
  housingType         HousingType @map("housing_type")
  isDisplaced         Boolean     @map("is_displaced")
  isRegisteredInCamp  Boolean     @map("is_registered_in_camp")
  hasElectricity      Boolean     @map("has_electricity")
  hasInternet         Boolean     @map("has_internet")
  notes               String?     @db.Text
  assessedAt          DateTime    @default(now()) @map("assessed_at")

  family     Family @relation(fields: [familyId], references: [id], onDelete: Cascade)
  assessedBy User   @relation("FamilyAssessedBy", fields: [assessedById], references: [id])

  @@index([assessedById])
  @@map("family_assessments")
}
```

#### `family_requests` - `FamilyRequest`

```prisma
model FamilyRequest {
  id                 BigInt              @id @default(autoincrement())
  familyId           BigInt              @map("family_id")
  title              String              @db.VarChar(200)
  beforeData         Json                @map("before_data")
  afterData          Json                @map("after_data")
  justification      String?             @db.Text
  status             FamilyRequestStatus @default(PENDING)
  reviewedById       BigInt?             @map("reviewed_by")
  reviewedAt         DateTime?           @map("reviewed_at")
  rejectionReason    String?             @map("rejection_reason") @db.Text
  cancellationReason String?             @map("cancellation_reason") @db.Text

  family     Family @relation(fields: [familyId], references: [id], onDelete: Restrict)
  reviewedBy User?  @relation("FamilyRequestReviewedBy", fields: [reviewedById], references: [id])

  @@index([familyId])
  @@index([reviewedById])
  @@index([status])
  @@map("family_requests")
}
```

### Volunteer

#### `volunteers` - `Volunteer`

```prisma
model Volunteer {
  id              BigInt          @id @default(autoincrement())
  fullName        String          @map("full_name") @db.VarChar(150)
  email           String          @unique @db.VarChar(255)
  phone           String          @db.VarChar(30)
  skills          String?         @db.Text
  status          VolunteerStatus @default(PENDING)
  createdAt       DateTime        @default(now()) @map("created_at")
  reviewedById    BigInt?         @map("reviewed_by")
  reviewedAt      DateTime?       @map("reviewed_at")
  rejectionReason String?         @map("rejection_reason") @db.Text

  reviewedBy      User?                 @relation("VolunteerReviewedBy", fields: [reviewedById], references: [id])
  assignments     VolunteerAssignment[]
  projectExpenses ProjectExpense[]

  @@index([status, createdAt])
  @@index([reviewedById])
  @@map("volunteers")
}
```

#### `volunteer_assignments` - `VolunteerAssignment`

```prisma
model VolunteerAssignment {
  id           BigInt   @id @default(autoincrement())
  volunteerId  BigInt   @map("volunteer_id")
  projectId    BigInt   @map("project_id")
  assignedById BigInt   @map("assigned_by_id")
  assignedAt   DateTime @default(now()) @map("assigned_at")
  notes        String?  @db.Text

  volunteer  Volunteer @relation(fields: [volunteerId], references: [id], onDelete: Cascade)
  project    Project   @relation(fields: [projectId], references: [id], onDelete: Cascade)
  assignedBy User      @relation("VolunteerAssignedBy", fields: [assignedById], references: [id])

  @@unique([volunteerId, projectId])
  @@index([projectId])
  @@index([assignedById])
  @@map("volunteer_assignments")
}
```

### Catalog

#### `categories` - `Category`

```prisma
model Category {
  id          BigInt       @id @default(autoincrement())
  name        CategoryType @unique
  description String?      @db.Text
  createdAt   DateTime     @default(now()) @map("created_at")
  updatedAt   DateTime     @updatedAt @map("updated_at")
  deletedAt   DateTime?    @map("deleted_at")

  items          Item[]
  parcelTemplates ParcelTemplate[]

  @@map("categories")
}
```

#### `items` - `Item`

```prisma
model Item {
  id          BigInt    @id @default(autoincrement())
  categoryId  BigInt    @map("category_id")
  name        String    @db.VarChar(150)
  unit        Unit
  description String?   @db.Text
  deletedAt   DateTime? @map("deleted_at")

  category                  Category                   @relation(fields: [categoryId], references: [id], onDelete: Restrict)
  inventoryItems            InventoryItem[]
  parcelItems               ParcelItem[]
  inventoryTransactionItems InventoryTransactionItem[]
  pledgedDonations          DonationItem[]

  @@index([categoryId])
  @@map("items")
}
```

### Parcel

#### `parcel_templates` - `ParcelTemplate`

```prisma
model ParcelTemplate {
  id          BigInt               @id @default(autoincrement())
  categoryId  BigInt               @map("category_id")
  name        String               @db.VarChar(150)
  description String?              @db.Text
  createdAt   DateTime             @default(now()) @map("created_at")
  status      ParcelTemplateStatus @default(DRAFT)
  createdById BigInt               @map("created_by_id")

  category                    Category                     @relation(fields: [categoryId], references: [id], onDelete: Restrict)
  createdBy                   User                         @relation(fields: [createdById], references: [id])
  inventoryParcels            InventoryParcel[]
  parcelItems                 ParcelItem[]
  projectParcels              ProjectParcelAid[]
  inventoryTransactionParcels InventoryTransactionParcel[]
  pledgedDonations            DonationParcel[]

  @@index([categoryId])
  @@index([createdById])
  @@map("parcel_templates")
}
```

`categoryId` is required for every parcel template and uses a restrictive foreign key. The category migration maps the approved built-in templates by exact name and checks for unknown templates before changing the table. If an existing database contains custom or renamed templates, add explicit category mappings for them before applying the migration; do not reset production data.

#### `parcel_items` - `ParcelItem`

```prisma
model ParcelItem {
  parcelTemplateId BigInt  @map("parcel_template_id")
  itemId           BigInt  @map("item_id")
  quantity         Decimal @db.Decimal(12, 3)

  parcelTemplate ParcelTemplate @relation(fields: [parcelTemplateId], references: [id], onDelete: Cascade)
  item           Item           @relation(fields: [itemId], references: [id], onDelete: Restrict)

  @@id([parcelTemplateId, itemId])
  @@map("parcel_items")
}
```

### Inventory & Inventory Transactions

#### `inventories` - `Inventory`

```prisma
model Inventory {
  id          BigInt   @id @default(autoincrement())
  name        String   @db.VarChar(150)
  branchId    BigInt   @map("branch_id")
  location    String?  @db.Text
  isActive    Boolean  @default(true) @map("is_active")
  createdAt   DateTime @default(now()) @map("created_at")
  updatedAt   DateTime @updatedAt @map("updated_at")
  createdById BigInt   @map("created_by_id")

  branch                   Branch                    @relation(fields: [branchId], references: [id])
  createdBy                User                      @relation(fields: [createdById], references: [id])
  inventoryItems           InventoryItem[]
  inventoryParcels         InventoryParcel[]
  projectParcelAllocations ProjectParcelAllocation[]
  sourceTransactions       InventoryTransaction[]    @relation("SourceInventory")
  destinationTransactions  InventoryTransaction[]    @relation("DestinationInventory")

  @@unique([branchId, name])
  @@index([createdById])
  @@map("inventories")
}
```

#### `inventory_items` - `InventoryItem`

```prisma
model InventoryItem {
  inventoryId       BigInt   @map("inventory_id")
  itemId            BigInt   @map("item_id")
  quantity          Decimal  @db.Decimal(12, 3)
  lowStockThreshold Decimal? @map("low_stock_threshold") @db.Decimal(12, 3)
  updatedAt         DateTime @default(now()) @updatedAt @map("updated_at")
  notes             String?  @db.Text

  inventory Inventory @relation(fields: [inventoryId], references: [id], onDelete: Restrict)
  item      Item      @relation(fields: [itemId], references: [id], onDelete: Restrict)

  @@id([inventoryId, itemId])
  @@map("inventory_items")
}
```

#### `inventory_parcels` - `InventoryParcel`

```prisma
model InventoryParcel {
  inventoryId      BigInt   @map("inventory_id")
  parcelTemplateId BigInt   @map("parcel_template_id")
  quantity         Int      @default(0)
  updatedAt        DateTime @default(now()) @updatedAt @map("updated_at")

  inventory      Inventory      @relation(fields: [inventoryId], references: [id], onDelete: Restrict)
  parcelTemplate ParcelTemplate @relation(fields: [parcelTemplateId], references: [id], onDelete: Restrict)

  @@id([inventoryId, parcelTemplateId])
  @@index([parcelTemplateId])
  @@map("inventory_parcels")
}
```

#### `inventory_transactions` - `InventoryTransaction`

```prisma
model InventoryTransaction {
  id                     BigInt                   @id @default(autoincrement())
  transactionType        InventoryTransactionType @map("transaction_type")
  donationId             BigInt?                  @map("donation_id")
  distributionId         BigInt?                  @map("distribution_id")
  sourceInventoryId      BigInt?                  @map("source_inventory_id")
  destinationInventoryId BigInt?                  @map("destination_inventory_id")
  projectId              BigInt?                  @map("project_id")
  notes                  String?                  @db.Text
  createdAt              DateTime                 @default(now()) @map("created_at")
  createdById            BigInt                   @map("created_by")

  donation             Donation?     @relation(fields: [donationId], references: [id], onDelete: SetNull)
  distribution         Distribution? @relation(fields: [distributionId], references: [id], onDelete: SetNull)
  project              Project?      @relation(fields: [projectId], references: [id], onDelete: SetNull)
  sourceInventory      Inventory?    @relation("SourceInventory", fields: [sourceInventoryId], references: [id], onDelete: SetNull)
  destinationInventory Inventory?    @relation("DestinationInventory", fields: [destinationInventoryId], references: [id], onDelete: SetNull)
  createdBy            User          @relation(fields: [createdById], references: [id], onDelete: Restrict)

  items   InventoryTransactionItem[]
  parcels InventoryTransactionParcel[]

  @@index([donationId])
  @@index([distributionId])
  @@index([projectId])
  @@index([sourceInventoryId])
  @@index([destinationInventoryId])
  @@map("inventory_transactions")
}
```

#### `inventory_transaction_items` - `InventoryTransactionItem`

```prisma
model InventoryTransactionItem {
  transactionId BigInt  @map("transaction_id")
  itemId        BigInt  @map("item_id")
  quantity      Decimal @db.Decimal(12, 3)

  transaction InventoryTransaction @relation(fields: [transactionId], references: [id], onDelete: Cascade)
  item        Item                 @relation(fields: [itemId], references: [id], onDelete: Restrict)

  @@id([transactionId, itemId])
  @@index([itemId])
  @@map("inventory_transaction_items")
}
```

#### `inventory_transaction_parcels` - `InventoryTransactionParcel`

```prisma
model InventoryTransactionParcel {
  transactionId    BigInt @map("transaction_id")
  parcelTemplateId BigInt @map("parcel_template_id")
  quantity         Int

  transaction    InventoryTransaction @relation(fields: [transactionId], references: [id], onDelete: Cascade)
  parcelTemplate ParcelTemplate       @relation(fields: [parcelTemplateId], references: [id], onDelete: Restrict)

  @@id([transactionId, parcelTemplateId])
  @@index([parcelTemplateId])
  @@map("inventory_transaction_parcels")
}
```

### Project

#### `projects` - `Project`

```prisma
model Project {
  id               BigInt        @id @default(autoincrement())
  name             String        @unique @db.VarChar(200)
  description      String?       @db.Text
  startDate        DateTime      @map("start_date") @db.Date
  endDate          DateTime?     @map("end_date") @db.Date
  status           ProjectStatus @default(DRAFT)
  createdById      BigInt        @map("created_by")
  projectManagerId BigInt?       @map("project_manager_id")
  createdAt        DateTime      @default(now()) @map("created_at")

  createdBy             User                   @relation("ProjectCreatedBy", fields: [createdById], references: [id], onDelete: Restrict)
  projectManager        User?                  @relation("ProjectManager", fields: [projectManagerId], references: [id], onDelete: SetNull)
  projectParcels        ProjectParcelAid[]
  distributions         Distribution[]
  projectFunds          ProjectFund[]
  monetaryAids          ProjectMonetaryAid[]
  inventoryTransactions InventoryTransaction[]
  donations             Donation[]
  volunteerAssignments  VolunteerAssignment[]

  @@index([createdById])
  @@index([projectManagerId])
  @@map("projects")
}
```

#### `project_parcels` - `ProjectParcelAid`

```prisma
model ProjectParcelAid {
  id               BigInt              @id @default(autoincrement())
  projectId        BigInt              @map("project_id")
  parcelTemplateId BigInt              @map("parcel_template_id")
  targetQuantity   Int                 @map("target_quantity")
  status           ProjectParcelStatus @default(PENDING)

  project        Project                   @relation(fields: [projectId], references: [id], onDelete: Cascade)
  parcelTemplate ParcelTemplate            @relation(fields: [parcelTemplateId], references: [id], onDelete: Restrict)
  allocations    ProjectParcelAllocation[]

  @@unique([projectId, parcelTemplateId])
  @@index([parcelTemplateId])
  @@map("project_parcels")
}
```

#### `project_parcel_allocations` - `ProjectParcelAllocation`

> A project parcel can be fulfilled from multiple inventories. Each row associates one project-parcel requirement with one inventory and tracks available quantity, beneficiary count, and related parcel receipts.

```prisma
model ProjectParcelAllocation {
  id                 BigInt @id @default(autoincrement())
  projectParcelId    BigInt @map("project_parcel_id")
  inventoryId        BigInt @map("inventory_id")
  availableQuantity  Int    @default(0) @map("available_quantity")
  beneficiariesCount Int    @default(0) @map("beneficiaries_count")

  projectParcel ProjectParcelAid       @relation(fields: [projectParcelId], references: [id], onDelete: Cascade)
  inventory     Inventory              @relation(fields: [inventoryId], references: [id], onDelete: Restrict)
  receipts      FamilyReceivedParcel[]

  @@unique([projectParcelId, inventoryId])
  @@index([inventoryId])
  @@map("project_parcel_allocations")
}
```

#### `project_monetary_aids` - `ProjectMonetaryAid`

```prisma
model ProjectMonetaryAid {
  id             BigInt                   @id @default(autoincrement())
  projectId      BigInt                   @map("project_id")
  projectFundId  BigInt?                  @map("project_fund_id")
  targetQuantity Int                      @default(1) @map("target_quantity")
  amount         Decimal                  @db.Decimal(15, 2)
  currency       String?                  @db.VarChar(3)
  description    String?                  @db.VarChar(255)
  status         ProjectMonetaryAidStatus @default(ACTIVE)

  project      Project                  @relation(fields: [projectId], references: [id], onDelete: Cascade)
  projectFund  ProjectFund?             @relation(fields: [projectFundId], references: [id], onDelete: Restrict)
  receivedAids FamilyReceivedMonetary[]

  @@index([projectId])
  @@index([projectFundId])
  @@map("project_monetary_aids")
}
```

#### `project_funds` - `ProjectFund`

```prisma
model ProjectFund {
  id                 BigInt   @id @default(autoincrement())
  projectId          BigInt   @map("project_id")
  financialAccountId BigInt   @map("financial_account_id")
  createdAt          DateTime @default(now()) @map("created_at")
  updatedAt          DateTime @updatedAt @map("updated_at")

  project               Project                @relation(fields: [projectId], references: [id], onDelete: Cascade)
  financialAccount      FinancialAccount       @relation(fields: [financialAccountId], references: [id], onDelete: Restrict)
  financialTransactions FinancialTransaction[]
  expenses              ProjectExpense[]
  monetaryAids          ProjectMonetaryAid[]

  @@unique([projectId, financialAccountId])
  @@index([financialAccountId])
  @@map("project_funds")
}
```

#### `project_expenses` - `ProjectExpense`

```prisma
model ProjectExpense {
  id                       BigInt                 @id @default(autoincrement())
  projectFundId            BigInt                 @map("project_fund_id")
  familyReceivedMonetaryId BigInt?                @unique @map("family_received_monetary_id")
  volunteerId              BigInt?                @map("volunteer_id")
  category                 ProjectExpenseCategory
  amount                   Decimal                @db.Decimal(15, 2)
  description              String?                @db.Text

  createdAt   DateTime @default(now()) @map("created_at")
  createdById BigInt   @map("created_by")

  financialTransaction   FinancialTransaction?
  familyReceivedMonetary FamilyReceivedMonetary? @relation(fields: [familyReceivedMonetaryId], references: [id], onDelete: Restrict)
  volunteer              Volunteer?              @relation(fields: [volunteerId], references: [id])
  projectFund            ProjectFund             @relation(fields: [projectFundId], references: [id], onDelete: Restrict)
  createdBy              User                    @relation(fields: [createdById], references: [id])

  @@index([projectFundId])
  @@map("project_expenses")
}
```

### Distribution

#### `distributions` - `Distribution`

```prisma
model Distribution {
  id              BigInt   @id @default(autoincrement())
  branchId        BigInt   @map("branch_id")
  projectId       BigInt   @map("project_id")
  distributedById BigInt   @map("distributed_by")
  distributedAt   DateTime @default(now()) @map("distributed_at")
  notes           String?  @db.Text

  branch                Branch                   @relation(fields: [branchId], references: [id])
  project               Project                  @relation(fields: [projectId], references: [id])
  distributedBy         User                     @relation(fields: [distributedById], references: [id])
  receivedParcels       FamilyReceivedParcel[]
  receivedMonetaries    FamilyReceivedMonetary[]
  inventoryTransactions InventoryTransaction[]

  @@index([projectId])
  @@index([branchId])
  @@index([distributedById])
  @@map("distributions")
}
```

#### `family_received_parcels` - `FamilyReceivedParcel`

```prisma
model FamilyReceivedParcel {
  id                        BigInt @id @default(autoincrement())
  distributionId            BigInt @map("distribution_id")
  familyId                  BigInt @map("family_id")
  projectParcelAllocationId BigInt @map("project_parcel_allocation_id")

  distribution Distribution            @relation(fields: [distributionId], references: [id], onDelete: Cascade)
  family       Family                  @relation(fields: [familyId], references: [id])
  allocation   ProjectParcelAllocation @relation(fields: [projectParcelAllocationId], references: [id], onDelete: Restrict)

  @@unique([distributionId, familyId, projectParcelAllocationId])
  @@index([distributionId])
  @@index([familyId])
  @@index([projectParcelAllocationId])
  @@map("family_received_parcels")
}
```

#### `family_received_monetaries` - `FamilyReceivedMonetary`

```prisma
model FamilyReceivedMonetary {
  id                   BigInt @id @default(autoincrement())
  distributionId       BigInt @map("distribution_id")
  familyId             BigInt @map("family_id")
  projectMonetaryAidId BigInt @map("project_monetary_aid_id")

  distribution       Distribution       @relation(fields: [distributionId], references: [id], onDelete: Cascade)
  family             Family             @relation(fields: [familyId], references: [id], onDelete: Restrict)
  projectMonetaryAid ProjectMonetaryAid @relation(fields: [projectMonetaryAidId], references: [id], onDelete: Restrict)
  projectExpense     ProjectExpense?

  @@unique([familyId, projectMonetaryAidId])
  @@index([distributionId])
  @@index([projectMonetaryAidId])
  @@map("family_received_monetaries")
}
```

### Donation

#### `donors` - `Donor`

```prisma
model Donor {
  id            BigInt    @id @default(autoincrement())
  name          String    @db.VarChar(255)
  contactPerson String    @map("contact_person") @db.VarChar(255)
  phone         String    @db.VarChar(30)
  email         String    @unique @db.VarChar(255)
  emailVerifiedAt DateTime? @map("email_verified_at")
  passwordHash  String    @map("password_hash")
  refreshToken  String?   @unique @map("refresh_token")
  sessionVersion Int      @default(0) @map("session_version")
  donorType     DonorType @map("donor_type")
  notes         String?   @db.Text
  createdAt     DateTime  @default(now()) @map("created_at")

  donations Donation[]
  accounts  DonorAccount[]

  @@map("donors")
}
```

#### `donor_accounts` - `DonorAccount`

```prisma
model DonorAccount {
  id              BigInt             @id @default(autoincrement())
  donorId         BigInt             @map("donor_id")
  totalDonated    Decimal            @default(0) @map("total_donated") @db.Decimal(15, 2)
  currency        String             @db.VarChar(3)
  lastDonationAt  DateTime?          @map("last_donation_at")
  firstDonationAt DateTime?          @map("first_donation_at")
  donationCount   Int                @default(0) @map("donation_count")
  status          DonorAccountStatus @default(ACTIVE)
  suspendedReason String?            @map("flagged_reason") @db.Text
  createdAt       DateTime           @default(now()) @map("created_at")
  updatedAt       DateTime           @updatedAt @map("updated_at")

  donor              Donor              @relation(fields: [donorId], references: [id], onDelete: Cascade)
  donationMonetaries DonationMonetary[]

  @@unique([donorId, currency])
  @@index([donorId])
  @@map("donor_accounts")
}
```

#### `donations` - `Donation`

> `Donation` is the shared record for a donor's contribution. Its kind-specific details live in related tables: an optional one-to-one monetary record and zero or more item and parcel records. A donation may contain multiple detail kinds; there is no type discriminator or requirement that a detail row exist.

```prisma
model Donation {
  id         BigInt         @id @default(autoincrement())
  donorId    BigInt         @map("donor_id")
  projectId  BigInt?        @map("project_id")
  status     DonationStatus @default(PENDING)
  createdAt  DateTime       @default(now()) @map("created_at")
  receivedAt DateTime?      @map("received_at") @db.Timestamptz(6)
  note       String?        @db.Text

  donor                 Donor                  @relation(fields: [donorId], references: [id], onDelete: Restrict)
  project               Project?               @relation(fields: [projectId], references: [id], onDelete: SetNull)
  monetary              DonationMonetary?
  pledgedItems          DonationItem[]
  pledgedParcels        DonationParcel[]
  financialTransaction  FinancialTransaction?
  inventoryTransactions InventoryTransaction[]

  @@index([donorId])
  @@index([projectId])
  @@map("donations")
}
```

#### `donation_monetaries` - `DonationMonetary`

```prisma
model DonationMonetary {
  donationId     BigInt               @id @map("donation_id")
  donorAccountId BigInt               @map("donor_account_id")
  amount         Decimal              @db.Decimal(15, 2)
  status         DonationDetailStatus @default(PENDING)

  donation     Donation     @relation(fields: [donationId], references: [id], onDelete: Cascade)
  donorAccount DonorAccount @relation(fields: [donorAccountId], references: [id], onDelete: Restrict)

  @@index([donorAccountId])
  @@map("donation_monetaries")
}
```

#### `donation_items` - `DonationItem`

```prisma
model DonationItem {
  donationId BigInt               @map("donation_id")
  itemId     BigInt               @map("item_id")
  quantity   Decimal              @db.Decimal(12, 3)
  status     DonationDetailStatus @default(PENDING)

  donation Donation @relation(fields: [donationId], references: [id], onDelete: Cascade)
  item     Item     @relation(fields: [itemId], references: [id], onDelete: Restrict)

  @@id([donationId, itemId])
  @@index([itemId])
  @@map("donation_items")
}
```

#### `donation_parcels` - `DonationParcel`

```prisma
model DonationParcel {
  donationId       BigInt               @map("donation_id")
  parcelTemplateId BigInt               @map("parcel_template_id")
  quantity         Int
  status           DonationDetailStatus @default(PENDING)

  donation       Donation       @relation(fields: [donationId], references: [id], onDelete: Cascade)
  parcelTemplate ParcelTemplate @relation(fields: [parcelTemplateId], references: [id], onDelete: Restrict)

  @@id([donationId, parcelTemplateId])
  @@index([parcelTemplateId])
  @@map("donation_parcels")
}
```

### Financial

#### `financial_accounts` - `FinancialAccount`

```prisma
model FinancialAccount {
  id          BigInt   @id @default(autoincrement())
  name        String   @db.VarChar(255)
  currency    String   @default("USD") @db.VarChar(3)
  description String?  @db.Text
  isActive    Boolean  @default(true) @map("is_active")
  createdAt   DateTime @default(now()) @map("created_at")

  sourceTransactions      FinancialTransaction[] @relation("SourceAccount")
  destinationTransactions FinancialTransaction[] @relation("DestinationAccount")
  projectFunds            ProjectFund[]
  salaryPayments          SalaryPayment[]
  expenses                Expense[]

  @@unique([name, currency])
  @@map("financial_accounts")
}
```

#### `financial_transactions` - `FinancialTransaction`

> A financial transaction can reference source records through optional unique foreign keys; these links are nullable and individually one-to-one where declared unique.

```prisma
model FinancialTransaction {
  id                   BigInt                   @id @default(autoincrement())
  transactionType      FinancialTransactionType @map("transaction_type")
  amount               Decimal                  @db.Decimal(15, 2)
  currency             String                   @default("USD") @db.VarChar(3)
  notes                String?                  @db.Text
  createdAt            DateTime                 @default(now()) @map("created_at")
  sourceAccountId      BigInt?                  @map("source_account_id")
  destinationAccountId BigInt?                  @map("destination_account_id")
  expenseCategoryId    BigInt?                  @unique @map("expense_category_id")
  donationId           BigInt?                  @unique @map("donation_id")
  projectFundId        BigInt?                  @map("project_fund_id")
  projectExpenseId     BigInt?                  @unique @map("project_expense_id")
  salaryPaymentId      BigInt?                  @unique @map("salary_payment_id")
  createdById          BigInt                   @map("created_by")

  sourceAccount      FinancialAccount? @relation("SourceAccount", fields: [sourceAccountId], references: [id])
  destinationAccount FinancialAccount? @relation("DestinationAccount", fields: [destinationAccountId], references: [id])
  expense            Expense?          @relation(fields: [expenseCategoryId], references: [id], onDelete: Restrict)
  donation           Donation?         @relation(fields: [donationId], references: [id])
  projectFund        ProjectFund?      @relation(fields: [projectFundId], references: [id], onDelete: SetNull)
  projectExpense     ProjectExpense?   @relation(fields: [projectExpenseId], references: [id], onDelete: Restrict)
  salaryPayment      SalaryPayment?    @relation(fields: [salaryPaymentId], references: [id])
  createdBy          User              @relation(fields: [createdById], references: [id])

  @@index([donationId])
  @@index([projectFundId])
  @@map("financial_transactions")
}
```

#### `expenses` - `Expense`

```prisma
model Expense {
  id                 BigInt              @id @default(autoincrement())
  category           ExpenseCategoryEnum
  amount             Decimal             @db.Decimal(15, 2)
  financialAccountId BigInt              @map("financial_account_id")
  createdById        BigInt              @map("created_by")
  createdAt          DateTime            @default(now()) @map("created_at")
  description        String?             @db.Text

  financialAccount     FinancialAccount      @relation(fields: [financialAccountId], references: [id], onDelete: Restrict)
  createdBy            User                  @relation("ExpenseCreatedBy", fields: [createdById], references: [id], onDelete: Restrict)
  financialTransaction FinancialTransaction?

  @@index([category])
  @@index([financialAccountId])
  @@index([createdById])
  @@index([createdAt])
  @@map("expenses")
}
```

#### `user_salaries` - `UserSalary`

```prisma
model UserSalary {
  id            BigInt    @id @default(autoincrement())
  userId        BigInt    @map("user_id")
  baseAmount    Decimal   @map("base_amount") @db.Decimal(15, 2)
  currency      String    @db.VarChar(3)
  effectiveFrom DateTime  @map("effective_from") @db.Date
  effectiveTo   DateTime? @map("effective_to") @db.Date
  createdAt     DateTime  @default(now()) @map("created_at")
  createdById   BigInt    @map("created_by")

  user      User            @relation("SalaryUser", fields: [userId], references: [id])
  createdBy User            @relation("SalaryCreatedBy", fields: [createdById], references: [id])
  payments  SalaryPayment[]

  @@map("user_salaries")
}
```

#### `salary_payments` - `SalaryPayment`

> `financialAccountId` is nullable, so the schema permits a payment record without an associated financial account.

```prisma
model SalaryPayment {
  id                 BigInt       @id @default(autoincrement())
  userSalaryId       BigInt       @map("user_salary_id")
  month              Int
  year               Int
  baseAmount         Decimal      @map("base_amount") @db.Decimal(15, 2)
  deductions         Decimal      @default(0) @db.Decimal(15, 2)
  bonuses            Decimal      @default(0) @db.Decimal(15, 2)
  netAmount          Decimal      @map("net_amount") @db.Decimal(15, 2)
  status             SalaryStatus @default(PENDING)
  paidAt             DateTime?    @map("paid_at")
  financialAccountId BigInt?      @map("financial_account_id")
  createdAt          DateTime     @default(now()) @map("created_at")
  createdById        BigInt       @map("created_by")

  userSalary           UserSalary            @relation(fields: [userSalaryId], references: [id])
  financialAccount     FinancialAccount?     @relation(fields: [financialAccountId], references: [id])
  createdBy            User                  @relation("PaymentCreatedBy", fields: [createdById], references: [id])
  financialTransaction FinancialTransaction?

  @@unique([userSalaryId, month, year])
  @@map("salary_payments")
}
```

## 3.7 Consistency Rules (Prisma-Enforced)

- Primary keys, required fields, defaults, foreign keys, referential actions, and uniqueness are defined in the model blocks above.
- A family has at most one assessment (`FamilyAssessment.familyId` is unique); the schema contains no family-assessment history table.
- Notable unique constraints include `(projectId, parcelTemplateId)` for project parcels, `(projectParcelId, inventoryId)` for allocations, `(projectId, financialAccountId)` for project funds, `(volunteerId, projectId)` for assignments, `(distributionId, familyId, projectParcelAllocationId)` for parcel receipts, `(familyId, projectMonetaryAidId)` for monetary receipts, `(donorId, currency)` for donor accounts, `(name, currency)` for financial accounts, and `(userSalaryId, month, year)` for salary payments.
- Donation detail cardinality is schema-enforced: `DonationMonetary` is one-to-one by its `donationId` primary key; item and parcel details use composite primary keys. The schema does not require any particular detail type to be present.
- Financial transaction links to `Expense`, `Donation`, `ProjectExpense`, and `SalaryPayment` are individually unique and nullable. The schema does not define a single required transaction-source discriminator.
- Soft-delete timestamps are nullable fields on `families`, `categories`, and `items`; active-row filtering is application logic, not a Prisma constraint.
- Foreign-key cascade, restrict, and set-null behavior is specified per relation in the model blocks; no additional deletion behavior is assumed here.

## 3.8 Recommended Indexes (from Prisma schema)

The following list contains only explicit `@unique`, `@@unique`, and `@@index` declarations. Primary-key declarations are shown in the model blocks; no additional index recommendations are inferred.

| Table | Prisma declaration |
|---|---|
| `branches` | `name        String          @unique @db.VarChar(150)` |
| `users` | `email              String    @unique @db.VarChar(255)` |
| `users` | `refreshToken       String?   @unique @map("refresh_token")` |
| `users` | `@@index([role])` |
| `users` | `@@index([branchId])` |
| `audit_logs` | `@@index([userId])` |
| `audit_logs` | `@@index([principalType, userId])` |
| `audit_logs` | `@@index([entityType, entityId])` |
| `audit_logs` | `@@index([branchId])` |
| `audit_logs` | `@@index([projectId])` |
| `audit_logs` | `@@index([action])` |
| `audit_logs` | `@@index([createdAt])` |
| `families` | `publicId           String       @unique @map("public_id") @db.VarChar(20)` |
| `families` | `refreshToken       String?      @unique @map("refresh_token")` |
| `families` | `primaryPhone       String       @unique @map("primary_phone") @db.VarChar(30)` |
| `families` | `@@index([status])` |
| `families` | `@@index([createdById])` |
| `families` | `@@index([verifiedById])` |
| `families` | `@@index([branchId])` |
| `family_members` | `nationalId        String           @unique @map("national_id") @db.VarChar(20)` |
| `family_members` | `@@index([familyId])` |
| `family_members` | `@@index([createdById])` |
| `family_assessments` | `familyId            BigInt      @unique @map("family_id")` |
| `family_assessments` | `@@index([assessedById])` |
| `family_requests` | `@@index([familyId])` |
| `family_requests` | `@@index([reviewedById])` |
| `family_requests` | `@@index([status])` |
| `volunteers` | `email           String          @unique @db.VarChar(255)` |
| `volunteers` | `@@index([status, createdAt])` |
| `volunteers` | `@@index([reviewedById])` |
| `volunteer_assignments` | `@@unique([volunteerId, projectId])` |
| `volunteer_assignments` | `@@index([projectId])` |
| `volunteer_assignments` | `@@index([assignedById])` |
| `categories` | `name        CategoryType @unique` |
| `items` | `@@index([categoryId])` |
| `parcel_templates` | `@@index([categoryId])` |
| `parcel_templates` | `@@index([createdById])` |
| `inventories` | `@@unique([branchId, name])` |
| `inventories` | `@@index([createdById])` |
| `inventory_parcels` | `@@index([parcelTemplateId])` |
| `inventory_transactions` | `@@index([donationId])` |
| `inventory_transactions` | `@@index([distributionId])` |
| `inventory_transactions` | `@@index([projectId])` |
| `inventory_transactions` | `@@index([sourceInventoryId])` |
| `inventory_transactions` | `@@index([destinationInventoryId])` |
| `inventory_transaction_items` | `@@index([itemId])` |
| `inventory_transaction_parcels` | `@@index([parcelTemplateId])` |
| `projects` | `name             String        @unique @db.VarChar(200)` |
| `projects` | `@@index([createdById])` |
| `projects` | `@@index([projectManagerId])` |
| `project_parcels` | `@@unique([projectId, parcelTemplateId])` |
| `project_parcels` | `@@index([parcelTemplateId])` |
| `project_parcel_allocations` | `@@unique([projectParcelId, inventoryId])` |
| `project_parcel_allocations` | `@@index([inventoryId])` |
| `project_monetary_aids` | `@@index([projectId])` |
| `project_monetary_aids` | `@@index([projectFundId])` |
| `project_funds` | `@@unique([projectId, financialAccountId])` |
| `project_funds` | `@@index([financialAccountId])` |
| `project_expenses` | `familyReceivedMonetaryId BigInt?                @unique @map("family_received_monetary_id")` |
| `project_expenses` | `@@index([projectFundId])` |
| `distributions` | `@@index([projectId])` |
| `distributions` | `@@index([branchId])` |
| `distributions` | `@@index([distributedById])` |
| `family_received_parcels` | `@@unique([distributionId, familyId, projectParcelAllocationId])` |
| `family_received_parcels` | `@@index([distributionId])` |
| `family_received_parcels` | `@@index([familyId])` |
| `family_received_parcels` | `@@index([projectParcelAllocationId])` |
| `family_received_monetaries` | `@@unique([familyId, projectMonetaryAidId])` |
| `family_received_monetaries` | `@@index([distributionId])` |
| `family_received_monetaries` | `@@index([projectMonetaryAidId])` |
| `donors` | `email         String    @unique @db.VarChar(255)` |
| `donors` | `refreshToken  String?   @unique @map("refresh_token")` |
| `donor_accounts` | `@@unique([donorId, currency])` |
| `donor_accounts` | `@@index([donorId])` |
| `donations` | `@@index([donorId])` |
| `donations` | `@@index([projectId])` |
| `donation_monetaries` | `@@index([donorAccountId])` |
| `donation_items` | `@@index([itemId])` |
| `donation_parcels` | `@@index([parcelTemplateId])` |
| `financial_accounts` | `@@unique([name, currency])` |
| `financial_transactions` | `expenseCategoryId    BigInt?                  @unique @map("expense_category_id")` |
| `financial_transactions` | `donationId           BigInt?                  @unique @map("donation_id")` |
| `financial_transactions` | `projectExpenseId     BigInt?                  @unique @map("project_expense_id")` |
| `financial_transactions` | `salaryPaymentId      BigInt?                  @unique @map("salary_payment_id")` |
| `financial_transactions` | `@@index([donationId])` |
| `financial_transactions` | `@@index([projectFundId])` |
| `expenses` | `@@index([category])` |
| `expenses` | `@@index([financialAccountId])` |
| `expenses` | `@@index([createdById])` |
| `expenses` | `@@index([createdAt])` |
| `salary_payments` | `@@unique([userSalaryId, month, year])` |
