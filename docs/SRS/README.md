
# Functional Requirements

This directory holds the functional requirements for the Takaful NGO Management System. I've split it **one file per module** so that a change in a module always has one obvious doc to update. Every file follows the same three-section structure, so reviewers always know where to look and I always know where to write.

**Companion documents:**
- `docs/API-specification.md` route-level detail (paths, methods, handlers, roles)
- `docs/users-&-roles.md` principals, roles, scoping rules
- `docs/architecture.md` module structure, design principles
- `docs/database/schema.md` Prisma models and relations
- `docs/SRS.md` — the parent Software Requirements Specification

**Scope of this directory:** functional requirements only. Non-functional requirements (performance, security posture, maintaninability, observability) live in the NFR section of `docs/nonfunctional-requirements.md`, and I don't repeat them here.

---

## Directory layout

```
docs/requirements/modules/
├── README.md                  ← this file
├── 01-auth.md
├── 02-family.md
├── 03-branches.md
├── 04-catalog.md
├── 05-parcel.md
├── 06-inventory.md
├── 07-project.md
├── 08-distribution.md
├── 09-donation.md
├── 10-financial.md
├── 11-salaries.md
├── 12-volunteers.md
└── 13-audit.md
```

The numeric prefix keeps the files in a stable order that matches the module ordering in `docs/API-specification.md` and the `src/modules/` tree. I renumber only if the module order changes in both the API specification and the source tree.

---

## File structure (every module file, same order)

Each module file has exactly three top-level sections. Nothing else goes at the top level.

```markdown
# <Module> — Functional Requirements

**Module:** `src/modules/<module>/`
**Submodules:** <comma-separated list>
**Endpoints covered:** <count> (see `docs/API-specification.md`)
**Authorization reference:** `docs/authorization.md` 
**Stories:** <n> · **Scenarios:** <n> · **FRs:** <n>

## 3.<n>.1 User Stories (with acceptance criteria)
## 3.<n>.2 Scenarios for complex flows (Given/When/Then)
## 3.<n>.3 Traceability Table (FR-ID ↔ story ↔ endpoint ↔ test)
```

The header block is five lines. The three sections are always in this order.

---

## Story template

I use this exact block for every story:

```markdown
#### US-<MOD>-<NNN> — <one-line capability>

**As a** <actor>
**I want** <capability>
**So that** <outcome>

**Acceptance criteria**

- AC1: Given <context>, when <action>, then <observable result>.
- AC2: Given <context>, when <action>, then <observable result>.

**Traceability:** FR-<MOD>-<NNN>, FR-<MOD>-<NNN>
**Endpoints:** `<METHOD> <path>`
**Tests:** `<path/to/test.ts>`
```

My rules for stories:
- One story = one capability.
- One acceptance criterion = one possible testable assertion.
- The endpoint is referenced in the traceability line, never in the story body.
- Every story references at least one FR-ID and at least one endpoint.

---

## Scenario template

Scenarios are **optional** and are written **directly under the story they belong to**. I use them only for:

- Multi-step flows (refresh rotation, donation settlement, distribution creation, payroll generation)
- Error paths with side effects (failed login → audit row, failed transfer → no balance change)
- Concurrency or uniqueness conflicts (e.g. duplicate `(projectId, parcelTemplateId)` in `project_parcels`)
- Ordering-sensitive flows (inventory transaction must lock and decrement stock in one transaction)

```markdown
##### Scenario S-<MOD>-<NNN> — <one-line scenario>

**Given** <precondition>
**And** <precondition>
**When** <action>
**Then** <observable result>
**And** <observable result>

**Traceability:** FR-<MOD>-<NNN>
**Tests:** `<path/to/test.ts>`
```

I aim for roughly one scenario per 3–5 stories. If the acceptance criteria already cover the happy path and one failure path, I don't add a scenario.

---

## Traceability table

One table at the bottom of each module file. Four columns.


| FR-ID | Story | Endpoints | Tests |
|---|---|---|---|
| FR-AUTH-001 | US-AUTH-001 | `POST /api/auth/login` | `tests/modules/auth/user-auth/login.test.ts` |
| FR-AUTH-002 | US-AUTH-001 | `POST /api/auth/login` | `tests/modules/auth/user-auth/login.test.ts` |


My rules for the table:
- `FR-ID` uses the module prefix (`FR-AUTH-001`, `FR-FAM-001`, `FR-INV-001`).
- `Story` is the story ID (`US-AUTH-001`). If multiple stories cover the FR, I list them comma-separated.
- `Endpoints` lists the effective path(s) from `docs/API-specification.md`. I never invent a path that is not in the API specification.
- `Tests` lists the test file path(s) relative to the repository root.
- One row per FR. One FR may appear across multiple rows if it maps to multiple endpoints, but I prefer one row per FR with comma-separated endpoints.

---

## ID conventions

| Prefix | Meaning | Example |
|---|---|---|
| `FR-<MOD>-<NNN>` | Functional requirement | `FR-AUTH-001` |
| `US-<MOD>-<NNN>` | User story | `US-AUTH-001` |
| `S-<MOD>-<NNN>` | Scenario | `S-AUTH-001` |
| `AC<n>` | Acceptance criterion inside a story | `AC1`, `AC2` |

---

## Module index

This table is the index of every module file. The **File** column links to the module file. The **Status** column tracks progress. The **Stories**, **Scenarios**, and **FRs** columns are the counts from each module file's header block and traceability table.

| # | Module | Code | File | Endpoints | Stories | Scenarios | FRs | Status |
|---|---|---|---|---|---|---|---|---|
| 01 | Auth | `AUTH` | [01-auth.md](./01-auth.md) | 12 | 12 | 7 | 27 | DRAFT |
| 02 | Family | `FAM` | [02-family.md](./02-family.md) | 27 | 28 | 15 | 61 | DRAFT |
| 03 | Branches | `BR` | [03-branches.md](./03-branches.md) | 6 | 7 | 4 | 17 | DRAFT |
| 04 | Catalog | `CAT` | [04-catalog.md](./04-catalog.md) | 10 | 13 | 8 | 24 | DRAFT |
| 05 | Parcels | `PCL` | [05-parcel.md](./05-parcel.md) | 5 | 6 | 6 | 18 | DRAFT |
| 06 | Inventory | `INV` | [06-inventory.md](./06-inventory.md) | 12 | 12 | 14 | 40 | DRAFT |
| 07 | Project | `PRJ` | [07-project.md](./07-project.md) | 23 | 22 | 15 | 64 | DRAFT |
| 08 | Distribution | `DST` | [08-distribution.md](./08-distribution.md) | 4 | 6 | 20 | 38 | DRAFT |
| 09 | Donation | `DON` | [09-donation.md](./09-donation.md) | 28 | 28 | 23 | 78 | DRAFT |
| 10 | Financial | `FIN` | [10-financial.md](./10-financial.md) | 13 | 14 | 19 | 56 | DRAFT |
| 11 | Salaries | `SAL` | [11-salaries.md](./11-salaries.md) | 8 | 8 | 15 | 42 | DRAFT |
| 12 | Volunteers | `VOL` | [12-volunteers.md](./12-volunteers.md) | 7 | 7 | 14 | 30 | DRAFT |
| 13 | Audit | `AUD` | [13-audit.md](./13-audit.md) | 1 | 5 | 9 | 20 | DRAFT |
| — | **Health** | — | direct route in `src/app.ts` | 1 | — | — | — | Not a module |
| — | **Totals** | — | — | **158** | **168** | **169** | **515** | — |

**Endpoint total:** 158 (157 across the 13 modules + 1 health route registered directly in `src/app.ts`). The counts match the endpoint inventory in [docs/API-specification.md](../API-specification.md).

**Requirements total:** 168 user stories, 169 scenarios, and 515 functional requirements across the 13 module files. The totals are the sum of each module file's header block and traceability table. If a module's counts change, update the module file first and then update this row.

Status values:

- `TODO` — not started
- `DRAFT` — stories written, under review
- `REVIEW` — reviewed, pending sign-off
- `DONE` — signed off, traceability complete

---

## What I don't put in a module file

- **Non-functional requirements:** they live in [docs/nonfunctions-requirements.md](../nonfunctional-requirements.md) Section 2.3 and the NFR section.
- **Role and permission tables:** they live in [docs/user-&-roles-specification.md](../user-&-roles-specification.md). A story may reference a role by name ("as an ADMIN"), but I don't repeat the permission matrix.
- **Endpoint signatures:** method, path, and query parameters live in [docs/API-specification.md](../API-specification.md). The story references the endpoint in the traceability line only.
- **Database details:** column names and constraints live in [docs/database/](../database/). The story may name a column in an acceptance criterion (for example, "the response must not include `password_hash`"), but I don't restate the schema itself.
- **Use cases:** this directory uses user stories + scenarios. I don't use use cases.
- **Test code:** the traceability table points to the test file path; the test itself lives in `tests/`.

---
