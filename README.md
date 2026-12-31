
# Takaful NGO Management System

Backend API for humanitarian aid distribution and NGO operations in the Gaza Strip.

[![CI](https://github.com/dinajendeya/takaful-ngo-management-system/actions/workflows/ci.yml/badge.svg)](https://github.com/dinajendeya/takaful-ngo-management-system/actions/workflows/ci.yml)

---

## What is this?

The Takaful NGO Management System is a modular monolith backend for a Gaza-based humanitarian NGO. It manages the full lifecycle of aid: beneficiary families and their assessments, inventory and warehouses, projects and their parcel or monetary aids, distributions to families, donations from donors, financial accounts and transactions, salaries, and volunteer assignments. Every sensitive mutation is written to an append-only audit log.

The system serves three authenticated principal types, staff users (eight roles), family principals, and donor principals, plus volunteer records. Full requirements are in [`docs/SRS.md`](./docs/SRS/README.md).

---

## Modules

Thirteen feature-based modules under `src/modules/`:

| Module | Responsibility |
|---|---|
| `auth` | Staff authentication and user management |
| `family` | Families, members, assessments, requests, family auth |
| `branches` | Branch records and lifecycle |
| `catalog` | Categories and items |
| `parcels` | Parcel templates |
| `inventory` | Warehouses, stock, inventory transactions |
| `project` | Projects, parcel aids, monetary aids, project funds, project expenses |
| `distribution` | Parcel and monetary distributions |
| `donation` | Donors, donor accounts, donations, receipt |
| `financial` | Accounts, expenses, financial transactions |
| `salaries` | Salary contracts and payments |
| `volunteers` | Volunteer applications, review, assignments, stipends |
| `audit` | Audit log listing |

---

## Tech stack

**Runtime:** Node.js (ESM), TypeScript, Express 5  
**Database:** PostgreSQL (Neon in production) with Prisma 7  
**Cache:** Redis (Upstash in production)  
**File storage:** Cloudinary  
**Auth:** JWT + bcrypt  
**Validation:** Zod  
**Tests:** Vitest + Supertest  
**CI/CD:** GitHub Actions

---

## Quick start

```bash
# 1. Clone and install
git clone https://github.com/dinajendeya/takaful-ngo-management-system.git
cd takaful-ngo-management-system
npm install

# 2. Configure environment
cp .env.example .env
# Fill in DATABASE_URL, REDIS_URL, CLOUDINARY_URL, JWT secret, NODE_ENV, PORT

# 3. Generate the Prisma client and apply migrations
npm run prisma:generate
npm run prisma:migrate

# 4. Run in development
npm run dev
```

The API listens on `http://localhost:3000` by default. `GET /api/health` returns `200` when the app is up.

### Password recovery and email verification

- USER recovery uses `/api/users/forgot-password`, `/api/users/reset-password`, `/api/users/verify-email`, and `/api/users/resend-verification`.
- DONOR recovery uses the same route names under `/api/donors`.
- FAMILY principals do not support email recovery or verification.
- Configure `RESEND_API_KEY`, `EMAIL_FROM`, and `FRONTEND_URL` for outbound email.
- If `FRONTEND_URL` is not configured, reset and verification links fall back to `https://takaful.example.com` for the current development deployment.
- Password-reset tokens expire after 15 minutes and email-verification tokens expire after 24 hours. Raw tokens are never stored or returned.

**Other scripts:**

| Script | Purpose |
|---|---|
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run the compiled server |
| `npm run lint` | Lint `src/` with ESLint |
| `npm test` | Type-check tests, then run the unit suite |
| `npm run test:integration` | Run the integration suite |
| `npm run test:catalog:integration` | Run the catalog integration suite |

---

## Documentation

| Document | What it covers |
|---|---|
| [`docs/SRS-intorduction.md`](docs/SRS-introduction.md.md) | Software Requirements Specification, scope, objectives, document index, glossary |
| [`docs/architecture.md`](docs/architecture.md) | Architecture style, stack, design principles, backend structure, deployment |
| [`docs/authorization.md`](./docs/authorization.md.md) | Principals, eight staff roles, permissions matrix, scoping rules, known gaps |
| [`docs/API-specification.md`](docs/API-specification.md) | Route-level API contract — paths, methods, handlers, roles, query parameters |
| [`docs/database/schema.md`](docs/database/database-design.md) | Prisma models, PostgreSQL tables, enums, relations, constraints, indexes |
| [`docs/SRS-environment.md`](docs/SRS-environment.md) | Runtime, dependencies, scripts, deployment environment, failure modes |
| [`docs/SRS/`](docs/SRS/README.md) | Functional requirements, one file per module, stories, scenarios, traceability |

---

## Project status

Backend API in development. The requirements set covers 13 modules, 168 user stories, 169 scenarios, and 515 functional requirements across 157 module endpoints plus 1 health route. Open gaps and design notes are recorded in the "Known gaps" sections of each module file and in `docs/authorization.md` section 6 if any.

---

## Connect With Me

[LinkedIn]([https://www.linkedin.com/in/dina-jundia-255207256](https://www.linkedin.com/in/dina-jendeya-255207256?utm_source=share&utm_campaign=share_via&utm_content=profile&utm_medium=android_app)) |
[GitHub](https://github.com/dinajendeya) |
[Email](dinajendeya@gmail.com)
