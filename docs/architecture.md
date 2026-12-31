# System Architecture Specification (Hackathon-Optimized)

## Gaza Aid Distribution & NGO Management System

**Version:** 2.0  
**Document Type:** Architecture Specification  
**Architecture Style:** Modular Monolith  
**Prepared for:** Gaza-based Humanitarian NGO  

---

## Table of Contents

1. [Architecture Overview](#1-architecture-overview)
2. [Design Principles](#2-design-principles)
3. [Technology Stack](#3-technology-stack)
4. [Backend Structure](#4-backend-structure)
5. [Family Module Architecture](#5-family-module-architecture)
6. [Frontend Structure](#6-frontend-structure)
7. [Validation Strategy](#7-validation-strategy)
8. [Authorization Strategy](#8-authorization-strategy)
9. [Authentication](#9-authentication)
10. [Data Layer](#10-data-layer)
11. [Caching Strategy](#11-caching-strategy)
12. [Logging](#12-logging)
13. [File Storage](#13-file-storage)
14. [File Generation](#14-file-generation)
15. [Deployment](#15-deployment)
16. [What Was Removed & Why](#16-what-was-removed--why)
17. [What Was Kept & Why](#17-what-was-kept--why)
18. [Roadmap: Post-Hackathon Evolution](#18-roadmap-post-hackathon-evolution)
19. [Summary](#19-summary)

---

## 1. Architecture Overview

### 1.1 Architecture Style

**Modular Monolith** a single Express.js application organized into clear feature-based modules. Each module owns its controllers, services, schemas, policies, and types. Modules communicate through service interfaces, never by directly accessing another module's database tables.

### 1.2 Why Modular Monolith


### 1.3 High-Level Diagram

```mermaid
flowchart TB
    subgraph Client
        WEB[Next.js 15 Web App]
    end

    subgraph Edge
        VERCEL[Vercel CDN]
    end

    subgraph Backend["Express.js Modular Monolith"]
        ATH[Auhenticate Middleware]
        ARZ[Authorize Middleware]
        VAL[Validate Middleware]
        API[Controllers]
        SVC[Services + Assertions]
        POL[Policies]
        PRISMA[Prisma ORM]
    end

    subgraph Data
        PG[(PostgreSQL<br/>Neon)]
        REDIS[(Redis<br/>Upstash)]
        CLOUD[(Cloudinary)]
    end

    WEB --> VERCEL
    VERCEL --> ATH
    ATH --> ARZ 
    ARZ --> VAL
    VAL --> API --> SVC
    SVC --> POL
    SVC --> PRISMA --> PG
    SVC --> REDIS
    SVC --> CLOUD
```

---

## 2. Design Principles

| # | Principle | Application |
|---|---|---|
| 1 | **REST API** | Resource-oriented endpoints, standard HTTP verbs, proper status codes |
| 2 | **Feature-Based Modules** | Each business capability lives in `src/modules/<feature>/` |
| 3 | **Multiple Controllers & Services per Module** | Split by sub-resource (families, members, assessments, requests) |
| 4 | **Zod for Validation** | Single schema source |
| 5 | **Service Assertions** | Business rules enforced inside services via `assert*()` methods |
| 6 | **Policies for Authorization** | `canX()` functions keep permission logic out of services |
| 7 | **RBAC** | Route-level `authorize()` decorator + authentication enforcement |
| 8 | **JWT Authentication** | Access token (15 min) + refresh token (7d) (simple rotation) |
| 9 | **bcrypt** | Modern password hashing |
| 10 | **Audit Logging** | Every sensitive mutation writes to `audit_logs` with before/after JSONB |
| 11 | **Soft Delete** | Users, families, donors, projects deactivated, never physically deleted |
| 12 | **PostgreSQL as Source of Truth** | Money, inventory, families all live in PostgreSQL |
| 13 | **Transactions for Cross-Domain Writes** | Donation settlement, distribution, and inventory movements use Prisma `$transaction` ensure rollback in faluiar |
| 14 | **Pragmatic Simplicity** | No abstractions that add files without immediate value |

---

## 3. Technology Stack

### 3.1 Backend

| Layer | Technology | Purpose |
|---|---|---|
| Framework | Express.js | Modular HTTP framework |
| Language | TypeScript | Type safety |
| ORM | Prisma | Type-safe database access |
| Database | PostgreSQL | Source of truth |
| Cache | Redis | Dashboard/report caching (IN PROGRESS) |
| Validation | Zod | Request schema validation |
| Auth | JWT + Bcrypt | Token authentication + password hashing |
| File Uploading | Cloudinary | Cloud-based (User Avatar) storage and management |
| API Docs | Postman | OpenAPI generation |
| CI/CD | GitHub Actions | Lint, test, build, deploy |
| Containerization | Docker | create an isolated composed container for backend and db |
| Excel | ExcelJS | Excel report generation (TODO) |
| PDF | pdf-lib | PDF receipts and reports (TODO) |

---

## 4. Backend Structure

### 4.1 Directory Layout

```
Repository root/
├── .github/
│   └── workflows/
│       └── ci.yml                         # GitHub Actions CI workflow
├── .postman/
│   └── resources.yaml                     # Postman workspace resources
├── docs/
│   ├── API-specification.md               # Implemented HTTP API reference
│   ├── architecture.md                    # Architecture and project structure                
│   ├── SRS.md                             # Software requirements specification
│   ├── assets/                            # Documentation images and assets
│   ├── database/                          # Database documentation
│       ├── database-design.md             # Database schema, enums and relationships
│       ├── erd.md                         # ERD diagram
│       ├── naming-convension.seed.ts      # describe the names currently declared in [`schema.prisma`](../../prisma/schema.prisma). 
│   └── learning-journey/                  # Development learning notes
├── postman/
│   ├── collections/                       # Saved API request collections
│   ├── documents/                         # Postman documentation
│   ├── environments/                      # Postman environment definitions
│   ├── flows/                             # Postman flows
│   ├── globals/                           # Postman global variables
│   ├── mocks/                             # Postman mock-server data
│   └── specs/                             # Postman API workspace data
├── prisma/
│   ├── schema.prisma                      # Database models and relations
│   ├── migrations/                        # Timestamped SQL migration folders
│   └── seeds/
│       ├── branch.seed.ts                 # Branch seed data
│       ├── catalog.seed.ts                # Category and item seed data
│       ├── distribution.seed.ts           # Distribution seed data
│       ├── donation.seed.ts               # Donation seed data
│       ├── family.seed.ts                 # Family seed data
│       ├── financial.seed.ts              # Financial seed data
│       ├── index.seed.ts                  # Seed entry point
│       ├── inventory.seed.ts              # Inventory seed data
│       ├── parcel.seed.ts                 # Parcel-template seed data
│       ├── project.seed.ts                # Project seed data
│       ├── salary.seed.ts                 # Salary seed data
│       └── user.seed.ts                   # User seed data
│       └── volunteer.seed.ts              # Volunteer seed data

├── src/
│   ├── app.ts                             # Express app, middleware, and router mounts
│   ├── server.ts                          # HTTP server startup
│   ├── common/
│   │   ├── cache/
│   │   │   ├── cache.keys.ts              # 
│   │   │   └── cache.service.ts           # 
│   │   ├── middlewares/
│   │   │   ├── authenticate.middleware.ts # JWT authentication
│   │   │   ├── authorize.middleware.ts    # Role and principal authorization
│   │   │   ├── error-handler.ts           # Central Express error handler
│   │   │   ├── require-family-password-changed.middleware.ts # Family password gate
│   │   │   ├── require-password-changed.middleware.ts # User password gate
│   │   │   ├── upload.middleware.ts       # File upload configuration
│   │   │   └── validate.middleware.ts    # Request schema validation
│   │   ├── schemas/
│   │   │   ├── common.schema.ts           # Shared request parameter schemas
│   │   │   └── pagination.schema.ts       # Shared pagination schema
│   │   ├── types/
│   │   │   ├── auth-user.ts               # Authenticated principal type
│   │   │   └── express.d.ts               # Express request type augmentation
│   │   └── utils/
│   │       ├── AppError.ts                # HTTP application error
│   │       ├── audit.ts                   # Shared audit-log writer
│   │       ├── jwt.ts                     # JWT helpers
│   │       ├── pagination.ts              # Pagination helpers
│   │       ├── parseId.ts                 # ID parsing helper
│   │       ├── password.ts                # Password hashing and verification
│   │       └── serializer.ts              # Response serialization helpers
│   ├── config/
│   │   ├── cloudinary.ts                  # Cloudinary client configuration
│   │   └── cloudinaryStorage.ts           # Cloudinary upload storage
│   ├── generated/
│   │   └── prisma/                        # Generated Prisma TypeScript client
│   │       ├── browser.ts                  # Generated browser client entry
│   │       ├── client.ts                   # Generated main client entry
│   │       ├── commonInputTypes.ts         # Generated shared input types
│   │       ├── enums.ts                    # Generated Prisma enums
│   │       ├── models.ts                   # Generated model exports
│   │       ├── internal/
│   │       │   ├── class.ts                # Generated Prisma runtime class
│   │       │   ├── prismaNamespace.ts      # Generated server namespace
│   │       │   └── prismaNamespaceBrowser.ts # Generated browser namespace
│   │       └── models/                    # Generated model-specific clients
│   │           ├── Address.ts              # Generated Address model client
│   │           ├── AuditLog.ts             # Generated AuditLog model client
│   │           ├── Branch.ts               # Generated Branch model client
│   │           ├── Category.ts             # Generated Category model client
│   │           ├── Distribution.ts         # Generated Distribution model client
│   │           ├── Donation.ts             # Generated Donation model client
│   │           ├── DonationItem.ts          # Generated DonationItem model client
│   │           ├── DonationMonetary.ts      # Generated DonationMonetary model client
│   │           ├── DonationParcel.ts        # Generated DonationParcel model client
│   │           ├── Donor.ts                # Generated Donor model client
│   │           ├── DonorAccount.ts          # Generated DonorAccount model client
│   │           ├── Expense.ts              # Generated Expense model client
│   │           ├── Family.ts               # Generated Family model client
│   │           ├── FamilyAssessment.ts      # Generated FamilyAssessment model client
│   │           ├── FamilyMember.ts          # Generated FamilyMember model client
│   │           ├── FamilyReceivedMonetary.ts # Generated FamilyReceivedMonetary model client
│   │           ├── FamilyReceivedParcel.ts  # Generated FamilyReceivedParcel model client
│   │           ├── FamilyRequest.ts         # Generated FamilyRequest model client
│   │           ├── FinancialAccount.ts      # Generated FinancialAccount model client
│   │           ├── FinancialTransaction.ts  # Generated FinancialTransaction model client
│   │           ├── Inventory.ts            # Generated Inventory model client
│   │           ├── InventoryItem.ts         # Generated InventoryItem model client
│   │           ├── InventoryParcel.ts       # Generated InventoryParcel model client
│   │           ├── InventoryTransaction.ts  # Generated InventoryTransaction model client
│   │           ├── InventoryTransactionItem.ts # Generated InventoryTransactionItem model client
│   │           ├── InventoryTransactionParcel.ts # Generated InventoryTransactionParcel model client
│   │           ├── Item.ts                 # Generated Item model client
│   │           ├── ParcelItem.ts           # Generated ParcelItem model client
│   │           ├── ParcelTemplate.ts        # Generated ParcelTemplate model client
│   │           ├── Project.ts              # Generated Project model client
│   │           ├── ProjectExpense.ts        # Generated ProjectExpense model client
│   │           ├── ProjectFund.ts           # Generated ProjectFund model client
│   │           ├── ProjectMonetaryAid.ts    # Generated ProjectMonetaryAid model client
│   │           ├── ProjectParcelAid.ts      # Generated ProjectParcelAid model client
│   │           ├── ProjectParcelAllocation.ts # Generated ProjectParcelAllocation model client
│   │           ├── SalaryPayment.ts         # Generated SalaryPayment model client
│   │           ├── User.ts                 # Generated User model client
│   │           ├── UserSalary.ts            # Generated UserSalary model client
│   │           ├── Volunteer.ts            # Generated Volunteer model client
│   │           └── VolunteerAssignment.ts   # Generated VolunteerAssignment model client
│   ├── lib/
│   │   └── prisma.ts                      # Shared Prisma client instance
│   └── modules/                           # Feature modules; file lists intentionally omitted
│       ├── audit/                          # Audit-log queries
│       ├── auth/
│       │   ├── user-auth/                  # User authentication
│       │   └── users/                      # User management
│       ├── branches/                       # Branch management
│       ├── catalog/
│       │   ├── categories/                 # Catalog categories
│       │   └── items/                      # Catalog items
│       ├── distribution/
│       │   ├── distributions/              # Distribution records and reads
│       │   ├── monetary-distributions/     # Monetary distribution operations
│       │   └── parcel-distributions/       # Parcel distribution operations
│       ├── donation/
│       │   ├── donations/                  # Donation records
│       │   ├── donor-accounts/             # Donor accounts
│       │   ├── donor-auth/                 # Donor authentication
│       │   └── donors/                     # Donor profiles and administration
│       ├── family/
│       │   ├── families/                   # Family records
│       │   ├── family-assessments/         # Family assessments
│       │   ├── family-auth/                # Family authentication
│       │   ├── family-members/             # Family members
│       │   └── family-requests/            # Family request workflow
│       ├── financial/
│       │   ├── accounts/                   # Financial accounts
│       │   ├── expenses/                   # Financial expenses
│       │   └── transactions/               # Financial transactions
│       ├── inventory/
│       │   ├── inventories/                # Inventories and stock
│       │   └── transactions/               # Inventory movements
│       ├── parcels/                        # Parcel templates
│       ├── project/
│       │   ├── expenses/                   # Project expenses
│       │   ├── monetary-aids/              # Project monetary aid
│       │   ├── parcel-aids/                # Project parcel aid
│       │   ├── project-funds/              # Project funds
│       │   └── projects/                   # Project records
│       ├── salary/
│       │   ├── contracts/                  # User salary contracts
│       │   └── payments/                   # Salary payments
│       └── volunteers/                     # Volunteer management
├── tests/
│   ├── builders/                          # Reusable test-data builders
│   │   ├── branch.builder.ts              # Example builder
│   │   ├── donor.builder.ts               # Example builder
│   │   ├── family.builder.ts              # Example builder
│   │   └── ...                            # Additional builders
│   ├── common/
│   │   └── middlewares/
│   ├── modules/                           # Test suites organized by module
│   │   ├── audit/
│   │   ├── auth/
│   │   │   └── user-auth/
│   │   │   └── users/
│   │   ├── branch/
│   │   ├── branches/
│   │   ├── catalog/
│   │   │   ├── categories/
│   │   │   └── items/
│   │   ├── distribution/
│   │   │   ├── distributions/
│   │   │   ├── monetary-distributions/
│   │   │   └── parcel-distributions/
│   │   ├── donation/
│   │   │   ├── donations/
│   │   │   ├── donor-auth/
│   │   │   └── donors/
│   │   │   └── donor-accounts/
│   │   ├── financial/
│   │   │   ├── expenses/
│   │   │   ├── financial-accounts/
│   │   │   └── transactions/
│   │   ├── inventory/
│   │   │   ├── inventories/
│   │   │   └── transactions/
│   │   ├── parcel/
│   │   ├── project/
│   │   │   ├── monetary-aids/
│   │   │   ├── parcel-aids/
│   │   │   ├── project-funds/
│   │   │   ├── project-expenses/
│   │   │   └── projects/
│   │   ├── salary/
│   │   │   ├── contracts/
│   │   │   └── payments/
│   │   └── volunteers/
│   └── setup/                             # Shared test setup utilities
├── .dockerignore                          # Docker build exclusions
├── .env                                   # Local environment variables (not committed)
├── .env.example                           # Environment-variable template
├── .env.test                              # Test environment configuration
├── .gitignore                             # Git exclusions
├── docker-compose.yml                     # Local container services
├── dockerfile                             # Application image build
├── eslint.config.js                       # ESLint configuration
├── package.json                           # Scripts and dependencies
├── package-lock.json                      # Locked npm dependency graph
├── prisma.config.ts                       # Prisma CLI configuration
├── README.md                              # Project overview and usage
├── skills-lock.json                       # Workspace skill lock data
├── tsconfig.json                          # Application TypeScript configuration
├── tsconfig.tests.json                    # Test TypeScript configuration
├── vitest.catalog.integration.config.ts   # Catalog integration-test configuration
├── vitest.integration.config.ts           # Integration-test configuration
└── vitest.unit.config.ts                  # Unit-test configuration
```


The `src/modules/` and `tests/` trees above intentionally show directories only. Module files are documented in the focused family example in Section 5; test type folders and test files are shown in the dedicated test-architecture section below.
Local dependency and build-output directories such as `node_modules/` and `dist/` are omitted from this source-oriented layout.

#### Test Architecture

Tests mirror the application’s module and submodule boundaries under `tests/modules/`. Unit, integration, and concurrency suites are separated inside a submodule when that test type applies:

```
tests/modules/financial/
├── expenses/
│   ├── unit/                              # Isolated schema/service behavior
│   ├── integration/                       # HTTP and real database behavior
│   └── concurrency/                       # Concurrent-write and race behavior
├── financial-accounts/
│   ├── unit/
│   ├── integration/
│   └── concurrency/
└── transactions/
    ├── unit/
    ├── integration/
    └── concurrency/
```

This is the existing financial test layout. Other modules use the same module/submodule organization, with only the test-type folders needed for that submodule; not every submodule has concurrency tests. Builders in `tests/builders/` provide reusable setup data, while shared helpers and test setup live in `tests/common/` and `tests/setup/`.

### 4.2 Module Responsibility Map

| Module | Responsibility | Core Tables |
|---|---|---|
| `auth` | Register, login, logout, refresh, password reset | `users` |
| `users` | Employee CRUD, activation, role change | `users` |
| `branches` | Branch CRUD, activation, statistics | `branches` |
| `families` | Families, members, assessments, family requests | `families`, `family_members`, `family_assessments`, `family_requests`, `addresses` |
| `projects` | Project CRUD, lifecycle, beneficiaries generation | `projects`, `project_parcels` |
| `project-beneficiaries` | Beneficiary selection, eligibility filtering | (project-scoped) |
| `inventory` | Categories, items, inventories, stock, inventory transactions | `categories`, `items`, `inventories`, `inventory_items`, `inventory_transactions`, `inventory_transaction_items`, `inventory_transaction_parcels` |
| `parcels` | Parcel templates, items, usage | `parcel_templates`, `parcel_items` |
| `distributions` | Distribution CRUD, receipts | `distributions` |
| `donors` | Donor CRUD, statistics, top donors | `donors` |
| `donation-requests` | Donor pledges with review workflow | `donation_requests` |
| `donations` | Donation CRUD, settlement, traceability | `donations` |
| `financial-accounts` | Account CRUD, balance, transactions | `financial_accounts` |
| `financial-transactions` | Money movements (donation, transfer, allocation, expense) | `financial_transactions` |
| `expense-categories` | Expense category CRUD, summary | `expense_categories` |
| `reports` | Cross-module report aggregation | (read-only) |
| `analytics` | Dashboard KPIs and charts | (read-only) |
| `audit` | Audit log query, entity history | `audit_logs` |

**Total: 18 modules**

---

## 5. Family Module Architecture

### Family Module Example

```
src/modules/family/
├── family-authorization.middleware.ts     # Family-principal and staff access checks
├── families/
│   ├── family.controller.ts               # Family HTTP handlers
│   ├── family.repository.ts               # Family persistence queries
│   ├── family.routes.ts                   # Family routes and middleware
│   ├── family.schema.ts                   # Family request validation schemas
│   ├── family.service.ts                   # Family business rules
│   └── family.types.ts                     # Family DTO and service types
├── family-assessments/
│   ├── family-assessment.controller.ts    # Assessment HTTP handlers
│   ├── family-assessment.repository.ts    # Assessment persistence queries
│   ├── family-assessment.routes.ts        # Assessment routes and middleware
│   ├── family-assessment.schema.ts        # Assessment request validation schemas
│   ├── family-assessment.service.ts       # Assessment business rules
│   └── family-assessment.types.ts         # Assessment DTO and service types
├── family-auth/
│   ├── ...                                # Follow the same structure
├── family-members/
│   ├── ...
└── family-requests/
    ├── ...
```

The family module shows the feature/submodule organization used across the application: routes and controllers define the HTTP boundary, schemas validate requests, services own business logic, and repositories handle persistence and prisma communication. A mapper is included where the submodule needs explicit response mapping. Other modules follow this same structure with only the files and submodules they need; for example, not every submodule has a mapper or its own authorization middleware.

---

## 7. Validation Strategy

### 7.1 Single Zod Schema per Operation

Schemas live in the module's `schema` file
```ts
// modules/families/schemas/create-family.schema.ts
import { z } from 'zod';

export const createUserSchema = z.object({
  fullName: z.string({ message: "Full name is required" })
    .min(3, { message: "Full name must be at least 3 characters" })
    .max(150, { message: "Full name cannot exceed 150 characters" }),
  email: emailSchema,
  role: z.enum(UserRole),
  branchId: idSchema,
  phone: phoneSchema.optional(),
});
```

exported DTO is infered in module's `types` file

```ts
export type CreateFamilyDto = z.infer<typeof CreateFamilySchema>;
```




### 7.2 Validation Layers

| Layer | Tool | Handles |
|---|---|---|
| **Transport** | Zod schemas | Types, formats, required fields, enums |
| **Business** | Service assertions | Cross-field rules, state transitions, ownership |
| **Database** | PostgreSQL constraints | Enums, foreign keys, CHECK constraints, unique indexes |


Business rules that Zod cannot express stay in services

---

## 8. Authorization Strategy

### 8.1 RBAC at Three Layers

| Layer | Mechanism | Purpose |
|---|---|---|
| **Route** | `authorize(...UserRole)` + `authorizePrincibleType(...PrincibleType)` | Reject unauthorized roles before service execution |
| **Service** | dedicated method | Enforce workflow and busness rules |
| **Policy** | `canX()` / `assertCanX()` | Ownership, branch scope, entity-specific rules  |

### 8.3 Role → Scope Map

| Role | Scope | Enforced By |
|---|---|---|
| ADM | Global | No filter |
| MGR | Own branch | Policy checks `branchId` |
| PRJ | Own projects only | Policy checks `projectId` |
| RES | Own branch + own created families | Policy checks `branchId` + `createdBy` |
| INV | Global inventory | No filter |
| FIN | Global finance | No filter |
| DNR | Own donations only | Service filters by `donorId` |

---

## 9. Authentication

### 9.1 Token Strategy

| Token | Lifetime | Storage | Purpose |
|---|---|---|---|
| Access Token | 15 minutes | httpOnly cookie | Authorize API requests |
| Refresh Token | 7 days | httpOnly cookie | Obtain new access token |

**Algorithm:** HS256 (symmetric), appropriate for the current scale. Upgrade to RS256 if external services need to verify tokens.

### 9.2 JWT Claims

```json
{
  sub: string;
  principalType: PrincipalType;
  role?: UserRole;
  branchId?: string | null;
  mustChangePassword?: boolean;
}
```

### 9.3 Refresh Token (Simple Rotation)

- Refresh endpoint issues a new access token and a new refresh token.
- Old refresh token is invalidated in Redis with a short TTL.
- Advanced reuse detection and token-family revocation are **deferred to post-hackathon**.

### 9.4 Password Hashing

- **Algorithm:** Bcrypt
- **Storage:** `users.password_hash` TEXT

### 9.5 Auth Flows
Three seprated portals for employees, families and donors. 
Currently volunteers have no dedicated portal, only an endpoint to create a pending volunteer. `POST /volunteer/register`

| Flow | Endpoint | Notes |
|---|---|---|
| Beneficiary registration | `POST /families/register` | Public |
| Donor registration | `POST /donors/register` | Public |
| User registration | `POST /users/register` | Public |

same with `login`, `logout`, `refresh` and so on ...   

| Flow | Endpoint | Notes |
|---|---|---|
| Logout | `POST /families/logout` | Authenticated |
| Logout | `POST /donors/logout` | Authenticated |
| Logout | `POST /users/logout` | Authenticated |


---

## 10. Data Layer

### 10.1 Prisma Setup

- **Schema:** [prisma/schema.prisma](../prisma/schema.prisma)
- **Migrations:** [prisma/migrations/](../prisma//migrations/) (committed to git)
- **Seed:** [prisma/seed/](../prisma/seeds/) (default admin, sample branches, categories, expenses ...) 
- **Client:** a prisma clinet object generated in [src/lib/prisma.ts](../src/lib/prisma.ts) and used accross modules

### 10.2 Transaction Strategy

Cross-domain writes must use Prisma `$transaction`:

| Operation | Tables Touched |
|---|---|
| Settle monetary donation | `donations`, `financial_transactions` |
| Settle physical donation | `donations`, `inventory_transactions`, `inventory_transaction_items`/`_parcels`, `inventory_items` |
| Record distribution | `distributions`, `project_parcels`, `inventory_items` |
| Transfer inventory | `inventory_transactions`, `inventory_transaction_items`, `inventory_items` (×2) |
| Approve family request | `family_requests`, `families`/`family_members` |
| Audit log | `audit_logs` |

Example:

```ts
await this.prisma.$transaction(async (tx) => {
  const donation = await tx.donation.create({ data: { ... } });
  await tx.financialTransaction.create({ data: { donationId: donation.id, ... } });
  await tx.auditlog.create({...})
  return donation;
});
```

**Rule:** API responses and request lookups use `public_id`, never internal `id`.

### 10.4 Soft Delete

| Entity | Mechanism |
|---|---|
| `users` | `is_active = false` |
| `branches` | `is_active = false` |
| `families` | `status = REJECTED` (never deleted) |
| `donors` | No delete (historical donations preserved) |
| `projects` | Only `DRAFT` can be hard-deleted; otherwise `status = ARCHIVED` |


---

## 11. Caching Strategy

### 11.1 Redis Usage (Currently IN PROGRESS)

| Cache Key | TTL | Invalidated By |
|---|---|---|
| `dashboard:{role}:{scope}` | 5 min | Any mutation in scope |
| `analytics:{report}:{params}` | 15 min | Nightly rebuild or manual refresh |
| `report:{type}:{params}` | 15 min | Same as analytics |
| `refresh:{userId}:{jti}` | 7 days | Logout, refresh rotation |
| `rate-limit:{ip}:{route}` | Sliding window | N/A |

### 11.2 What is NOT Cached

- Authentication decisions (always resolve live)
- Permission checks (always from token + policy)
- Financial balances (computed from transactions)
- Audit logs (immutable, never cached)
- Family or beneficiary personal data

### 11.3 Rules

- **PostgreSQL is source of truth.** Redis only caches expensive read aggregates.
- **Write-through invalidation.** Services invalidate affected keys after successful mutations.

---


### 12 Health Checks

| Endpoint | Purpose |
|---|---|
| `GET /health` | Liveness — returns 200 if process is up |

Readiness, version, and metrics endpoints are deferred to post-hackathon.

---

## 13. File Storage

### 13.1 Cloudinary Usage

| Asset | Path | Visibility | Status |
|---|---|---|---|
| User profile photo | `users/:id/avatar` | Signed URL | DONE |
| Family document scans | `families/{familyId}/documents` | Signed URL | TODO |
| Generated PDFs | `receipts/{distributionId}` | Signed URL, 30-day TTL | TODO|

### 13.2 Rules

- All assets use signed URLs with short TTL (never public).
- Images are resized on upload (max 1024px width).
- Uploads validated for MIME type and size (≤5 MB).

---

## 14. Deployment

### 15.1 Environments

| Environment  | Backend | Database | Redis |
|---|---|---|---|
| **Local** | `localhost:3000` | Docker Postgres | Docker Redis |
| **Production** | Render | Neon | Upstash |

### 15.2 CI/CD Pipeline

```mermaid
flowchart LR
    DEV[Developer push] --> GH[GitHub]
    GH --> CI[GitHub Actions]
    CI --> LINT[Lint + Typecheck]
    LINT --> TEST[Unit Tests]
    TEST --> BUILD[Build]
    BUILD --> MIGRATE[Prisma Migrate Deploy]
    MIGRATE --> DEPLOY_FE[Deploy Frontend to Vercel]
    MIGRATE --> DEPLOY_BE[Deploy Backend to Railway]
    DEPLOY_FE --> DONE[Release]
    DEPLOY_BE --> DONE
```

### 15.3 Topology

```mermaid
flowchart TB

    

    subgraph Upstash
        REDIS[(Redis)]
    end

    subgraph Neon
        PG[(PostgreSQL)]
    end

    subgraph Cloudinary
        FILES[(File Storage)]
    end

    BE1 --> REDIS
    BE1 --> PG
    BE1 --> FILES
```

### 15.4 Environment Variables

| Variable | Example |
|---|---|
| `DATABASE_URL` | `postgresql://...?sslmode=require` |
| `REDIS_URL` | `redis://...` |
| `JWT_ACCESS_SECRET` | 64-byte random string |
| `JWT_REFRESH_SECRET` | 64-byte random string |
| `JWT_ACCESS_TTL` | `15m` |
| `JWT_REFRESH_TTL` | `7d` |
| `CLOUDINARY_URL` | `cloudinary://...` |

Configuration is validated by a Zod schema at startup; missing vars cause immediate exit.

---

## 17. What Was Kept & Why

| Kept | Why |
|---|---|
| **Modular Monolith** | Correct architecture for team size and timeline |
| **JWT + RBAC** | Simple, stateless, well-understood |
| **Bcrypt** | Modern password hashing |
| **Feature-based modules** | Clean boundaries without microservice overhead |
| **Zod everywhere** | One validation schema |
| **Policies** | Keeps authorization out of services |
| **Assertions in services** | Keeps business rules explicit |
| **Audit logs** | Required for NGO accountability |
| **Financial transactions as source of truth** | Prevents double-counting |
| **Inventory transactions as source of truth** | Single ledger for stock |
| **Donation Request + Family Request workflows** | Core to NGO integrity |
| **Separate donor, user and beneficiary portals** | Dignity and privacy |
| **Redis** | Cheap to add now, painful to add later |
| **Cloudinary** | Removes self-hosted file storage pain |
| **Render + Neon + Upstash** | Best free/cheap tier combination |
| **GitHub Actions** | Standard CI/CD |

---

## 19. Summary

### 19.1 Final Stack

| Layer | Technology |
|---|---|
| **Architecture** | Modular Monolith |
| **Backend** | NodeJS, ExpressJS, TypeScript, Prisma, Zod, JWT, Bcrypt, Postman, ExcelJS, pdf-lib |
| **Database** | PostgreSQL (Neon) |
| **Cache** | Redis (Upstash) |
| **File Storage** | Cloudinary |
| **Deployment** | Render + Neon + Upstash + Cloudinary |
| **CI/CD** | GitHub Actions |

### 19.2 Key Architectural Decisions

| Decision | Rationale |
|---|---|
| Modular monolith over microservices | Small team, tight timeline, strong internal boundaries preserve optionality |
| Zod everywhere (drop class-validator) | One schema, no duplication |
| Repository layer | Prisma is already the data layer; Repositories can call it directly |
| Policies folder per module | Permission logic stays out of services |
| Assertions in services | Business rules are explicit and testable |
| 13 modules | Merged tightly-coupled sub-resources |
| Redis kept | Low cost, high future value |
| Cloudinary kept | Avoids self-hosting file storage |
| Token rotation | Simple rotation is enough for the demo |

*End of Architecture Specification v2.0*