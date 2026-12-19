# Software Requirements Specification

## Takaful NGO Management System

**Version:** 3.0
**Document Type:** Software Requirements Specification
**Prepared for:** Gaza-based Humanitarian NGO
**Status:** Revised Draft for Review

---

## Table of Contents

1. [Introduction](#1-introduction)
2. [Document Index](#2-document-index)
3. [Glossary](#3-glossary)

---

## 1. Introduction

### 1.1 Purpose

This document defines the software requirements for the Takaful NGO Management System, an integrated platform for a Gaza-based humanitarian NGO. The system enables fair, transparent, and auditable distribution of humanitarian aid to families in need, while providing full lifecycle management of beneficiaries, inventory, projects, donations, and financial resources.

This SRS is the top-level requirements document. It states the scope, objectives, and the glossary of terms used across the project. The detailed requirements live in the companion documents listed in section 2. This document links to them rather than restating them.

### 1.2 Scope

The system is a web-based, backend-driven platform consisting of thirteen functional modules:

1. **Auth** — staff authentication, user management
2. **Family** — family records, members, assessments, requests, family authentication
3. **Branches** — branch records and lifecycle
4. **Catalog** — categories and items
5. **Parcels** — reusable parcel templates and their contents
6. **Inventory** — warehouses, stock, and inventory transactions
7. **Project** — projects, parcel aids, monetary aids, project funds, project expenses
8. **Distribution** — parcel and monetary distributions to families
9. **Donation** — donors, donor accounts, donations, financial and inventory receipt
10. **Financial** — accounts, expenses, financial transactions
11. **Salaries** — salary contracts and salary payments
12. **Volunteers** — volunteer applications, review, assignments, stipends
13. **Audit** — audit log listing

The system serves three authenticated principal types — staff users with eight roles, family principals, and donor principals — and records one non-authenticated record type: volunteers. The full principal and role model is in [`docs/authorization.md`](./authorization.md).

**Out of scope:** mobile client, donor portal front-end, family portal front-end, payment gateway integration, offline mode. The current repository contains the backend API only.

### 1.3 Objectives

- **Fair distribution** — rule-based, filter-driven beneficiary selection so aid reaches the most needy families first.
- **Traceability** — track every donated item, parcel, and monetary unit from donor to beneficiary.
- **Accountability** — maintain immutable audit logs for all sensitive operations (verify, reject, distribute, transfer).
- **Decentralization** — allow branch-level operation across Gaza governorates while maintaining central oversight.
- **Financial integrity** — provide a double-entry-style ledger linking donations to projects and expenses.
- **Least privilege** — enforce strict role-based access so each principal sees only what they need.
- **Donor transparency** — give donors visibility into how their contributions were used.
- **Beneficiary dignity** — give families a limited portal to view their status, aid history, and submit correction requests.
- **Clean separation of concerns** — donations, financial transactions, and inventory transactions represent distinct business events and remain normalised without duplication.

### 1.4 Problems the System Solves

| Problem | Solution |
|---|---|
| Duplicate or ghost beneficiaries | Unique national ID per family member; verification workflow |
| Unequal aid distribution | Assessment-driven eligibility filtering and project beneficiary selection |
| Lost or unaccounted inventory | Every movement is a transaction with source/destination and an audit log |
| Donor distrust | Donor portal shows donation status, utilisation, and impact |
| No financial oversight | Central ledger links donations → accounts → projects → expenses |
| Paper-based family records | Digitised family, member, assessment, and address records |
| Unclear staff responsibility | Eight well-defined roles with explicit permissions |
| No accountability for changes | JSONB before/after audit records for every critical mutation |
| Cross-branch inconsistencies | Branch scoping, central admin oversight, branch audit logs |
| Unverified donor pledges | Dedicated donation workflow with review and approval |
| Beneficiaries cannot correct data | Family-request workflow with before/after JSONB snapshots |
| Duplicate donation data across tables | Donations are the single source of truth; money lives in financial transactions, quantities live in inventory transactions |

### 1.5 Document Conventions

- **Module files** live under [`docs/requirements/modules/`](./requirements/modules/README.md), one file per module. They are the source of truth for story-level detail.
- **IDs** use the module prefix: `FR-<MOD>-<NNN>` for functional requirements, `US-<MOD>-<NNN>` for user stories, `S-<MOD>-<NNN>` for scenarios. The module codes (`AUTH`, `FAM`, `BR`, `CAT`, `PCL`, `INV`, `PRJ`, `DST`, `DON`, `FIN`, `SAL`, `VOL`, `AUD`) are defined in the module README.
- **Status values** used in the module index: `TODO` (not started), `DRAFT` (stories written, under review), `REVIEW` (reviewed, pending sign-off), `DONE` (signed off, traceability complete).
- **Companion documents** are authoritative for their subject; this SRS links to them rather than restating them.

---

## 2. Document Index

This SRS is the top-level entry point. Each companion document is authoritative for its subject. Where a module file and a companion document disagree, the module file is authoritative for story-level detail and the companion document is authoritative for its own subject; the disagreement is a blocker for sign-off.

| # | Document | What it owns |
|---|---|---|
| 1 | [`docs/architecture.md`](./architecture.md) | Architecture style, technology stack, design principles, backend structure, middleware, data layer, caching, logging, file storage, deployment |
| 2 | [`docs/authorization.md`](./authorization.md) | Principal types, the eight staff roles, role-by-capability permissions matrix, service-level scoping rules, audit scoping, known authorization gaps |
| 3 | [`docs/API-specification.md`](./API-specification.md) | Route-level API contract: effective paths, HTTP methods, handlers, authorization, declared query parameters, endpoint inventory |
| 4 | [`docs/database/schema.md`](./database/schema.md) | Prisma models, PostgreSQL tables, enums, relations, constraints, indexes, consistency rules |
| 5 | [`docs/SRS-environment.md`](./SRS-environment.md) | Runtime, dependency versions, scripts, deployment environment, external service failure modes, upgrade policy |
| 6 | [`docs/requirements/modules/README.md`](./requirements/modules/README.md) | Module file index, story and scenario templates, ID conventions, module status, requirements totals |
| 7 | [`docs/requirements/modules/01-auth.md`](./requirements/modules/01-auth.md) | Auth module functional requirements |
| 8 | [`docs/requirements/modules/02-family.md`](./requirements/modules/02-family.md) | Family module functional requirements |
| 9 | [`docs/requirements/modules/03-branches.md`](./requirements/modules/03-branches.md) | Branches module functional requirements |
| 10 | [`docs/requirements/modules/04-catalog.md`](./requirements/modules/04-catalog.md) | Catalog module functional requirements |
| 11 | [`docs/requirements/modules/05-parcels.md`](./requirements/modules/05-parcels.md) | Parcels module functional requirements |
| 12 | [`docs/requirements/modules/06-inventory.md`](./requirements/modules/06-inventory.md) | Inventory module functional requirements |
| 13 | [`docs/requirements/modules/07-project.md`](./requirements/modules/07-project.md) | Project module functional requirements |
| 14 | [`docs/requirements/modules/08-distribution.md`](./requirements/modules/08-distribution.md) | Distribution module functional requirements |
| 15 | [`docs/requirements/modules/09-donation.md`](./requirements/modules/09-donation.md) | Donation module functional requirements |
| 16 | [`docs/requirements/modules/10-financial.md`](./requirements/modules/10-financial.md) | Financial module functional requirements |
| 17 | [`docs/requirements/modules/11-salaries.md`](./requirements/modules/11-salaries.md) | Salaries module functional requirements |
| 18 | [`docs/requirements/modules/12-volunteers.md`](./requirements/modules/12-volunteers.md) | Volunteers module functional requirements |
| 19 | [`docs/requirements/modules/13-audit.md`](./requirements/modules/13-audit.md) | Audit module functional requirements |
| 20 | `prisma/schema.prisma` | Source of truth for the database schema |
| 21 | `package.json` | Source of truth for dependency versions and script definitions |

**Requirements totals:** 168 user stories, 169 scenarios, and 515 functional requirements across the 13 module files, covering all 157 module endpoints plus the 1 health route registered directly in `src/app.ts` (158 documented endpoints in total). The per-module breakdown is in [`docs/requirements/modules/README.md`](./requirements/modules/README.md).

---

## 3. Glossary

| Term | Definition |
|---|---|
| Family | A household registered as a beneficiary unit. |
| Assessment | A structured survey capturing a family's socioeconomic and housing conditions. |
| Family Request | A proposed change to a family's record submitted by a beneficiary and reviewed by staff. |
| Parcel | A predefined bundle of items (e.g., Winter Parcel = 2 blankets + 1 heater). |
| Distribution | A recorded event where a family receives a parcel or monetary aid from a project. |
| Donation | The received contribution (monetary or physical), linked to a donor and optionally a project. |
| Financial Transaction | An atomic movement of money between a source and destination; the sole holder of monetary amounts. |
| Inventory Transaction | An atomic movement of items or parcels between a source and destination; the sole holder of physical quantities. |
| Settlement | The act of creating the financial or inventory transaction that fulfils a donation. |
| Principal | An authenticated actor in the system: a staff user, a family, or a donor. |
| Audit Log | An append-only record of a mutation, with before/after JSONB values, written in the same transaction as the mutation. |
| Module | A feature-based unit of the backend under `src/modules/<feature>/`, with its own controllers, services, policies, and types. |
| Story (US-`<MOD>`-`<NNN>`) | A user story in a module file, with acceptance criteria. |
| Scenario (S-`<MOD>`-`<NNN>`) | A Given/When/Then example under a story for a non-obvious flow. |
| Functional Requirement (FR-`<MOD>`-`<NNN>`) | A stable requirement ID referenced by stories and the traceability table. |

---

## Change Log

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | — | — | Initial draft. |
| 2.0 | — | — | Revised draft with introduction, objectives, problems, and glossary. |
| 3.0 | 2026-12-14 | — | Restructured as the top-level SRS. Kept Introduction, added Document Index and Document Conventions, updated the Glossary. Detailed requirements, architecture, authorization, API specification, database schema, and operating environment now live in their own companion documents (see section 2). Added requirements totals (168 stories, 169 scenarios, 515 functional requirements across 157 module endpoints plus 1 health route). |

---

*End of SRS v3.0*