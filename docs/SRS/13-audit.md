# Audit — Functional Requirements

**Module:** `src/modules/audit/`
**Submodules:** `audit`  
**Endpoints covered:** 1 (see `docs/API-specification.md`)  
**Authorization reference:** `docs/authorization.md` §3.4, §4.1  
**Stories:** 5 · **Scenarios:** 9 · **FRs:** 20

---

## 3.13.1 User Stories (with acceptance criteria)

### Audit log listing (`/api/audits`)

#### US-AUD-001: Admin lists audit logs with filters and pagination

**As an** `ADMIN` user
**I want** to list audit logs with filters and pagination
**So that** I can review every recorded mutation across the system

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user, when the user submits `GET /api/audits` with no query parameters, then the response is `200` with `data` containing up to 20 audit rows and `meta` containing `{ page: 1, limit: 20, total, totalPages }`.
- AC2: Given the `action` query parameter, when the `ADMIN` user submits `GET /api/audits?action=LOGIN`, then `data` contains only audit rows with `action = LOGIN` and `meta.total` reflects the filtered count.
- AC3: Given an `action` that is not one of the `AuditAction` enum values (`LOGIN`, `LOGIN_FAILED`, `LOGOUT`, `CHANGE_PASSWORD`, `CREATE`, `UPDATE`, `DELETE`, `VERIFY`, `REJECT`, `APPROVE`, `CANCEL`, `ARCHIVE`, `SUSPEND`, `ACTIVATE`, `DEACTIVATE`, `DISTRIBUTE`, `RECEIVE`, `TRANSFER`, `ADJUSTMENT`, `PROCESS`, `PAY_SALARY`, `EXPENSE`, `ASSIGN`), when the request is validated, then the response is `400` with a validation error on the `action` field.
- AC4: Given the `entityType` query parameter, when the `ADMIN` user submits `GET /api/audits?entityType=USER`, then `data` contains only audit rows with `entityType = USER` and `meta.total` reflects the filtered count.
- AC5: Given an `entityType` that is not one of the `AuditEntityType` enum values, when the request is validated, then the response is `400` with a validation error on the `entityType` field.
- AC6: Given the `userId` query parameter, when the `ADMIN` user submits `GET /api/audits?userId=1`, then `data` contains only audit rows with `userId = 1`.
- AC7: Given a `userId` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `userId` field.
- AC8: Given the `branchId` query parameter, when the `ADMIN` user submits `GET /api/audits?branchId=1`, then `data` contains only audit rows with `branchId = 1`.
- AC9: Given a `branchId` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `branchId` field.
- AC10: Given the `projectId` query parameter, when the `ADMIN` user submits `GET /api/audits?projectId=1`, then `data` contains only audit rows with `projectId = 1`.
- AC11: Given a `projectId` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `projectId` field.
- AC12: Given the `startDate` and/or `endDate` query parameters, when the `ADMIN` user submits `GET /api/audits?startDate=2026-01-01&endDate=2026-12-31`, then `data` contains only audit rows with `createdAt >= startDate` and `createdAt <= endDate`.
- AC13: Given a `startDate` or `endDate` that is not a valid date, when the request is validated, then the response is `400` with a validation error on the offending field.
- AC14: Given a `page` and `limit` in the query, when the `ADMIN` user submits `GET /api/audits?page=2&limit=10`, then `data` contains the second page of up to 10 audit rows and `meta.page` is `2`.
- AC15: Given a `limit` greater than 100, when the request is validated, then the response is `400` with a validation error on the `limit` field.
- AC16: Given the `ADMIN` user supplies multiple filters, when the user submits `GET /api/audits?action=CREATE&entityType=USER&userId=1`, then `data` contains only audit rows that match all supplied filters (AND semantics).
- AC17: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-AUD-001, FR-AUD-002, FR-AUD-003, FR-AUD-004, FR-AUD-005  
**Endpoints:** `GET /api/audits`  
**Tests:** `tests/modules/audit/list.test.ts`

##### Scenario S-AUD-001: Admin lists audit logs and sees rows across all branches, projects, and entity types

**Given** an authenticated `ADMIN` user
**And** audit rows exist for users, families, branches, projects, inventories, financial transactions, and donations across multiple branches and projects
**When** the user submits `GET /api/audits`
**Then** the response is `200`
**And** `data` contains rows from every branch, project, and entity type
**And** `meta.total` reflects every audit row in the system

**Traceability:** FR-AUD-001
**Tests:** `tests/modules/audit/list-admin-unscoped.test.ts`

##### Scenario S-AUD-002: Admin combines filters with AND semantics

**Given** an authenticated `ADMIN` user
**And** audit rows exist for `action = CREATE`, `entityType = USER`, and `userId = 1`
**And** audit rows exist for `action = UPDATE`, `entityType = USER`, and `userId = 1`
**And** audit rows exist for `action = CREATE`, `entityType = FAMILY`, and `userId = 2`
**When** the user submits `GET /api/audits?action=CREATE&entityType=USER&userId=1`
**Then** the response is `200`
**And** `data` contains only the rows matching all three filters (`action = CREATE`, `entityType = USER`, `userId = 1`)
**And** `meta.total` reflects only the matching rows

**Traceability:** FR-AUD-002  
**Tests** `tests/modules/audit/list-admin-and-filters.test.ts`

---

#### US-AUD-002: Finance manager lists audit logs scoped to financial entity types

**As a** `FINANCE_MANAGER` user
**I want** to list audit logs for financial entity types
**So that** I can review the financial mutations I am responsible for

**Acceptance criteria**

- AC1: Given an authenticated `FINANCE_MANAGER` user, when the user submits `GET /api/audits` with no query parameters, then `data` contains only audit rows whose `entityType` is in `{FINANCIAL_TRANSACTION, FINANCIAL_ACCOUNT, EXPENSE, PROJECT_EXPENSE, EXPENSE_CATEGORY, SALARY, MONETARY_DONATION, MONETARY_DISTRIBUTION}` and `meta.total` reflects the scoped count.
- AC2: Given the `FINANCE_MANAGER` user supplies a `entityType` filter that is a financial entity type, when the user submits `GET /api/audits?entityType=EXPENSE`, then `data` contains only audit rows with `entityType = EXPENSE` (the filter intersects with the finance scope, producing the same set).
- AC3: Given the `FINANCE_MANAGER` user supplies an `entityType` filter that is not a financial entity type (for example `entityType = USER`), when the user submits `GET /api/audits?entityType=USER`, then the response is `200` and `data` is empty (the filter intersects with the finance scope, producing no rows).
- AC4: Given the `FINANCE_MANAGER` user supplies other filters (`action`, `userId`, `branchId`, `projectId`, `startDate`, `endDate`), when the user submits the query, then `data` contains only rows matching the supplied filters AND the finance entity-type scope.
- AC5: Given an `action`, `entityType`, `userId`, `branchId`, `projectId`, `startDate`, or `endDate` that fails validation, when the request is validated, then the response is `400` with a validation error on the offending field.
- AC6: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-AUD-006, FR-AUD-007  
**Endpoints:** `GET /api/audits`  
**Tests:** `tests/modules/audit/list-finance-scoping.test.ts`

##### Scenario S-AUD-003: Finance manager sees only financial entity-type rows

**Given** an authenticated `FINANCE_MANAGER` user
**And** audit rows exist with `entityType = EXPENSE`, `entityType = FINANCIAL_TRANSACTION`, and `entityType = USER`
**When** the user submits `GET /api/audits`
**Then** the response is `200`
**And** `data` contains the `EXPENSE` and `FINANCIAL_TRANSACTION` rows
**And** `data` does not contain the `USER` row
**And** `meta.total` reflects only the finance entity-type rows

**Traceability:** FR-AUD-006  
**Tests:** `tests/modules/audit/list-finance-entity-scoping.test.ts`

##### Scenario S-AUD-004: Finance manager narrows their scope with a non-financial entity-type filter and gets an empty result

**Given** an authenticated `FINANCE_MANAGER` user
**And** audit rows exist with `entityType = USER`
**When** the user submits `GET /api/audits?entityType=USER`
**Then** the response is `200`
**And** `data` is empty
**And** `meta.total` is `0`

**Traceability:** FR-AUD-007  
**Tests:** `tests/modules/audit/list-finance-narrow-to-empty.test.ts`

---

#### US-AUD-003: Inventory manager lists audit logs scoped to inventory entity types

**As an** `INVENTORY_MANAGER` user
**I want** to list audit logs for inventory entity types
**So that** I can review the inventory mutations I am responsible for

**Acceptance criteria**

- AC1: Given an authenticated `INVENTORY_MANAGER` user, when the user submits `GET /api/audits` with no query parameters, then `data` contains only audit rows whose `entityType` is in `{INVENTORY, INVENTORY_TRANSACTION, ITEM, PARCEL, ITEM_DONATION, PARCEL_DONATION, PARCEL_DISTRIBUTION}` and `meta.total` reflects the scoped count.
- AC2: Given the `INVENTORY_MANAGER` user supplies an `entityType` filter that is an inventory entity type, when the user submits `GET /api/audits?entityType=INVENTORY`, then `data` contains only audit rows with `entityType = INVENTORY`.
- AC3: Given the `INVENTORY_MANAGER` user supplies an `entityType` filter that is not an inventory entity type (for example `entityType = EXPENSE`), when the user submits `GET /api/audits?entityType=EXPENSE`, then the response is `200` and `data` is empty.
- AC4: Given the `INVENTORY_MANAGER` user supplies other filters, when the user submits the query, then `data` contains only rows matching the supplied filters AND the inventory entity-type scope.
- AC5: Given an `action`, `entityType`, `userId`, `branchId`, `projectId`, `startDate`, or `endDate` that fails validation, when the request is validated, then the response is `400` with a validation error on the offending field.
- AC6: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-AUD-008, FR-AUD-009  
**Endpoints:** `GET /api/audits`  
**Tests:** `tests/modules/audit/list-inventory-scoping.test.ts`

##### Scenario S-AUD-005: Inventory manager sees only inventory entity-type rows

**Given** an authenticated `INVENTORY_MANAGER` user
**And** audit rows exist with `entityType = INVENTORY`, `entityType = INVENTORY_TRANSACTION`, and `entityType = EXPENSE`
**When** the user submits `GET /api/audits`
**Then** the response is `200`
**And** `data` contains the `INVENTORY` and `INVENTORY_TRANSACTION` rows
**And** `data` does not contain the `EXPENSE` row

**Traceability:** FR-AUD-008  
**Tests:** `tests/modules/audit/list-inventory-entity-scoping.test.ts`

---

#### US-AUD-004: Branch manager lists audit logs scoped to their branch

**As a** `BRANCH_MANAGER` user
**I want** to list audit logs for my branch
**So that** I can review the branch's mutations without seeing other branches' activity

**Acceptance criteria**

- AC1: Given an authenticated `BRANCH_MANAGER` user whose `branchId` is `B1`, when the user submits `GET /api/audits` with no query parameters, then `data` contains only audit rows with `branchId = B1` and `meta.total` reflects the branch-scoped count.
- AC2: Given an authenticated `BRANCH_MANAGER` user whose `branchId` is `NULL`, when the user submits `GET /api/audits`, then the response is `403` with the message `You are not authorized to view audit logs`.
- AC3: Given the `BRANCH_MANAGER` user whose `branchId` is `B1` supplies a `branchId` filter equal to `B1`, when the user submits `GET /api/audits?branchId=B1`, then `data` contains only audit rows with `branchId = B1`.
- AC4: Given the `BRANCH_MANAGER` user whose `branchId` is `B1` supplies a `branchId` filter that is not `B1` (for example `branchId = B2`), when the user submits `GET /api/audits?branchId=B2`, then the response is `200` and `data` is empty (the filter intersects with the caller's branch scope, producing no rows).
- AC5: Given the `BRANCH_MANAGER` user supplies other filters, when the user submits the query, then `data` contains only rows matching the supplied filters AND the caller's branch scope.
- AC6: Given an `action`, `entityType`, `userId`, `branchId`, `projectId`, `startDate`, or `endDate` that fails validation, when the request is validated, then the response is `400` with a validation error on the offending field.
- AC7: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-AUD-010, FR-AUD-011  
**Endpoints:** `GET /api/audits`  
**Tests:** `tests/modules/audit/list-branch-scoping.test.ts`

##### Scenario S-AUD-006: Branch manager sees only rows from their branch

**Given** an authenticated `BRANCH_MANAGER` whose `branchId` is `B1`
**And** audit rows exist with `branchId = B1` and `branchId = B2`
**When** the user submits `GET /api/audits`
**Then** the response is `200`
**And** `data` contains only the `branchId = B1` rows
**And** `data` does not contain the `branchId = B2` rows

**Traceability:** FR-AUD-010  
**Tests:** `tests/modules/audit/list-branch-entity-scoping.test.ts`

##### Scenario S-AUD-007: Branch manager with no assigned branch is forbidden

**Given** an authenticated `BRANCH_MANAGER` whose `branchId` is `NULL`
**When** the user submits `GET /api/audits`
**Then** the response is `403` with the message `You are not authorized to view audit logs`
**And** no audit data is returned

**Traceability:** FR-AUD-011  
**Tests:** `tests/modules/audit/list-branch-manager-no-branch.test.ts`

---

#### US-AUD-005: Project manager lists audit logs scoped to their assigned projects

**As a** `PROJECT_MANAGER` user
**I want** to list audit logs for the projects I manage
**So that** I can review those projects' mutations without seeing other projects' activity

**Acceptance criteria**

- AC1: Given an authenticated `PROJECT_MANAGER` user, when the user submits `GET /api/audits` with no query parameters, then `data` contains only audit rows whose `projectId` is in the set of project ids where `projects.project_manager_id = caller.id` and `meta.total` reflects the project-scoped count.
- AC2: Given a `PROJECT_MANAGER` user with no assigned projects, when the user submits `GET /api/audits`, then the response is `200` with `data: []` and `meta.total = 0`.
- AC3: Given the `PROJECT_MANAGER` user supplies a `projectId` filter equal to a project they manage, when the user submits `GET /api/audits?projectId=<managedId>`, then `data` contains only audit rows with that `projectId`.
- AC4: Given the `PROJECT_MANAGER` user supplies a `projectId` filter equal to a project they do not manage, when the user submits `GET /api/audits?projectId=<unmanagedId>`, then the response is `200` and `data` is empty (the filter intersects with the caller's project scope, producing no rows).
- AC5: Given the `PROJECT_MANAGER` user supplies a `projectId` filter that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `projectId` field.
- AC6: Given the `PROJECT_MANAGER` user supplies other filters, when the user submits the query, then `data` contains only rows matching the supplied filters AND the caller's project scope.
- AC7: Given an `action`, `entityType`, `userId`, `branchId`, `projectId`, `startDate`, or `endDate` that fails validation, when the request is validated, then the response is `400` with a validation error on the offending field.
- AC8: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-AUD-012, FR-AUD-013, FR-AUD-014  
**Endpoints:** `GET /api/audits`  
**Tests:** `tests/modules/audit/list-project-manager-scoping.test.ts`

##### Scenario S-AUD-008: Project manager sees only rows from their assigned projects

**Given** an authenticated `PROJECT_MANAGER` whose `id` is `U1`
**And** project `PR1` has `projectManagerId = U1`
**And** project `PR2` has `projectManagerId = U2`
**And** audit rows exist with `projectId = PR1` and `projectId = PR2`
**When** the user submits `GET /api/audits`
**Then** the response is `200`
**And** `data` contains only the `projectId = PR1` rows
**And** `data` does not contain the `projectId = PR2` rows

**Traceability:** FR-AUD-012  
**Tests:** `tests/modules/audit/list-project-manager-entity-scoping.test.ts`

##### Scenario S-AUD-009: Project manager with no assigned projects sees an empty list

**Given** an authenticated `PROJECT_MANAGER` whose `id` is `U1`
**And** no project has `projectManagerId = U1`
**When** the user submits `GET /api/audits`
**Then** the response is `200`
**And** `data` is `[]`
**And** `meta.total` is `0`

**Traceability:** FR-AUD-013  
**Tests:** `tests/modules/audit/list-project-manager-no-projects.test.ts`

---

## 3.13.2 Scenarios for complex flows (Given/When/Then)

| Scenario | Parent story | Summary |
|---|---|---|
| S-AUD-001 | US-AUD-001 | Admin lists audit logs and sees rows across all branches, projects, and entity types |
| S-AUD-002 | US-AUD-001 | Admin combines filters with AND semantics |
| S-AUD-003 | US-AUD-002 | Finance manager sees only financial entity-type rows |
| S-AUD-004 | US-AUD-002 | Finance manager narrows their scope with a non-financial entity-type filter and gets an empty result |
| S-AUD-005 | US-AUD-003 | Inventory manager sees only inventory entity-type rows |
| S-AUD-006 | US-AUD-004 | Branch manager sees only rows from their branch |
| S-AUD-007 | US-AUD-004 | Branch manager with no assigned branch is forbidden |
| S-AUD-008 | US-AUD-005 | Project manager sees only rows from their assigned projects |
| S-AUD-009 | US-AUD-005 | Project manager with no assigned projects sees an empty list |

---

## 3.13.3 Traceability Table (FR-ID ↔ story ↔ endpoint ↔ test)

| FR-ID | Story | Endpoints | Tests |
|---|---|---|---|
| FR-AUD-001 | US-AUD-001 | `GET /api/audits` | `tests/modules/audit/list.test.ts`, `tests/modules/audit/list-admin-unscoped.test.ts` |
| FR-AUD-002 | US-AUD-001 | `GET /api/audits` | `tests/modules/audit/list.test.ts`, `tests/modules/audit/list-admin-and-filters.test.ts` |
| FR-AUD-003 | US-AUD-001 | `GET /api/audits` | `tests/modules/audit/list.test.ts` |
| FR-AUD-004 | US-AUD-001 | `GET /api/audits` | `tests/modules/audit/list.test.ts` |
| FR-AUD-005 | US-AUD-001 | `GET /api/audits` | `tests/modules/audit/list.test.ts` |
| FR-AUD-006 | US-AUD-002 | `GET /api/audits` | `tests/modules/audit/list-finance-scoping.test.ts`, `tests/modules/audit/list-finance-entity-scoping.test.ts` |
| FR-AUD-007 | US-AUD-002 | `GET /api/audits` | `tests/modules/audit/list-finance-scoping.test.ts`, `tests/modules/audit/list-finance-narrow-to-empty.test.ts` |
| FR-AUD-008 | US-AUD-003 | `GET /api/audits` | `tests/modules/audit/list-inventory-scoping.test.ts`, `tests/modules/audit/list-inventory-entity-scoping.test.ts` |
| FR-AUD-009 | US-AUD-003 | `GET /api/audits` | `tests/modules/audit/list-inventory-scoping.test.ts` |
| FR-AUD-010 | US-AUD-004 | `GET /api/audits` | `tests/modules/audit/list-branch-scoping.test.ts`, `tests/modules/audit/list-branch-entity-scoping.test.ts` |
| FR-AUD-011 | US-AUD-004 | `GET /api/audits` | `tests/modules/audit/list-branch-scoping.test.ts`, `tests/modules/audit/list-branch-manager-no-branch.test.ts` |
| FR-AUD-012 | US-AUD-005 | `GET /api/audits` | `tests/modules/audit/list-project-manager-scoping.test.ts`, `tests/modules/audit/list-project-manager-entity-scoping.test.ts` |
| FR-AUD-013 | US-AUD-005 | `GET /api/audits` | `tests/modules/audit/list-project-manager-scoping.test.ts`, `tests/modules/audit/list-project-manager-no-projects.test.ts` |
| FR-AUD-014 | US-AUD-005 | `GET /api/audits` | `tests/modules/audit/list-project-manager-scoping.test.ts` |
| FR-AUD-015 | US-AUD-001 | `GET /api/audits` | `tests/modules/audit/list.test.ts` |
| FR-AUD-016 | US-AUD-001 | `GET /api/audits` | `tests/modules/audit/list.test.ts` |
| FR-AUD-017 | US-AUD-001 | `GET /api/audits` | `tests/modules/audit/list.test.ts` |
| FR-AUD-018 | US-AUD-001 | `GET /api/audits` | `tests/modules/audit/list.test.ts` |
| FR-AUD-019 | US-AUD-001 | `GET /api/audits` | `tests/modules/audit/list.test.ts` |
| FR-AUD-020 | US-AUD-001 | `GET /api/audits` | `tests/modules/audit/list.test.ts` |

---

## 3.13.4 Functional Requirements (reference list)

| FR-ID | Requirement |
|---|---|
| FR-AUD-001 | The system shall list audit logs to `ADMIN` with pagination (`page` default 1, `limit` default 20, maximum 100) and no scope restriction. |
| FR-AUD-002 | The system shall apply all supplied filters (`action`, `entityType`, `userId`, `branchId`, `projectId`, `startDate`, `endDate`) with AND semantics. |
| FR-AUD-003 | The system shall validate the `action` filter as an `AuditAction` enum value and the `entityType` filter as an `AuditEntityType` enum value. |
| FR-AUD-004 | The system shall validate the `userId`, `branchId`, and `projectId` filters as positive integer strings and the `startDate` and `endDate` filters as valid dates. |
| FR-AUD-005 | The system shall validate the `limit` filter as not exceeding 100. |
| FR-AUD-006 | The system shall restrict `GET /api/audits` for a `FINANCE_MANAGER` to audit rows whose `entityType` is in `{FINANCIAL_TRANSACTION, FINANCIAL_ACCOUNT, EXPENSE, PROJECT_EXPENSE, EXPENSE_CATEGORY, SALARY, MONETARY_DONATION, MONETARY_DISTRIBUTION}`. |
| FR-AUD-007 | The system shall intersect the finance entity-type scope with any user-supplied filters so that a filter pointing outside the scope produces an empty result rather than an unfiltered result. |
| FR-AUD-008 | The system shall restrict `GET /api/audits` for an `INVENTORY_MANAGER` to audit rows whose `entityType` is in `{INVENTORY, INVENTORY_TRANSACTION, ITEM, PARCEL, ITEM_DONATION, PARCEL_DONATION, PARCEL_DISTRIBUTION}`. |
| FR-AUD-009 | The system shall intersect the inventory entity-type scope with any user-supplied filters so that a filter pointing outside the scope produces an empty result rather than an unfiltered result. |
| FR-AUD-010 | The system shall restrict `GET /api/audits` for a `BRANCH_MANAGER` to audit rows whose `branch_id` matches the caller's branch, and shall return `403` with the message `You are not authorized to view audit logs` when the caller has no assigned branch. |
| FR-AUD-011 | The system shall intersect the branch scope with any user-supplied `branchId` filter so that a filter pointing outside the caller's branch produces an empty result rather than an unfiltered result. |
| FR-AUD-012 | The system shall restrict `GET /api/audits` for a `PROJECT_MANAGER` to audit rows whose `project_id` is in the set of project ids where `projects.project_manager_id = caller.id`. |
| FR-AUD-013 | The system shall return an empty result with `meta.total = 0` for a `PROJECT_MANAGER` with no assigned projects. |
| FR-AUD-014 | The system shall intersect the project scope with any user-supplied `projectId` filter so that a filter pointing outside the caller's projects produces an empty result rather than an unfiltered result. |
| FR-AUD-015 | The system shall filter `GET /api/audits` by `createdAt >= startDate` when `startDate` is supplied, and by `createdAt <= endDate` when `endDate` is supplied. |
| FR-AUD-016 | The system shall return `403` with the message `You are not authorized to view audit logs` when the caller's role is not in `{ADMIN, FINANCE_MANAGER, INVENTORY_MANAGER, BRANCH_MANAGER, PROJECT_MANAGER}`. |
| FR-AUD-017 | The system shall return `meta` pagination on `GET /api/audits` with `page`, `limit`, and `total` reflecting the filtered query and the caller's authorization scope. |
| FR-AUD-018 | The system shall reject `GET /api/audits` when the caller is an `HR`, `FIELD_RESEARCHER`, or `DISTRIBUTOR` staff user, returning `403`. |
| FR-AUD-019 | The system shall resolve the `PROJECT_MANAGER`'s project scope by querying `projects` for all project ids whose `project_manager_id` matches the caller's `id` before applying the audit query. |
| FR-AUD-020 | The system shall not modify the audit rows in any way on read: the audit log listing is read-only. |

---

## 3.13.5 Known gaps and notes

- **`AuditLog` has no Prisma relations:** the `audit_logs` table (see `docs/database/schema.md`) has scalar `userId`, `branchId`, and `projectId` columns that are **not** declared as foreign keys. The audit service therefore does not join to `users`, `branches`, or `projects` when listing; it reads the scalar columns as stored. This is consistent with the audit log being an append-only record. Tests should assert the scalar values as written, not relational lookups.
- **`PROJECT_MANAGER` project scope resolution:** the `list` handler for `PROJECT_MANAGER` calls `projectRepository.findIdsByManagerId(parseId(requestUser.sub))` before constructing the `projectId: { in: projectIds }` filter. The repository is expected to return the ids of all projects whose `project_manager_id` matches the caller's `id`. The handler does not fail when the list is empty; the query then uses `projectId: { in: [] }`, which matches no rows. US-AUD-005 AC2 and S-AUD-009 capture the resulting `data: []` and `meta.total = 0`.
- **`BRANCH_MANAGER` branch scope:** the `list` handler throws `403` with `You are not authorized to view audit logs` when a `BRANCH_MANAGER` has no assigned branch, before any query runs. US-AUD-004 AC2 and S-AUD-007 capture this. Unlike the `PROJECT_MANAGER` case, which returns an empty result, the `BRANCH_MANAGER` case returns `403`. This asymmetry is intentional in the current implementation: the `PROJECT_MANAGER` with no projects can legitimately have no audit rows to view, while the `BRANCH_MANAGER` with no branch has a misconfigured account.
- **Scope intersection is implicit:** the scope condition is pushed onto the `conditions` array as a `where` clause on the same field as any user-supplied filter (for example `{ branchId: parseId(requestUser.branchId) }` for `BRANCH_MANAGER` and `{ branchId: parseId(query.branchId) }` for the user filter). When both are present, the query has two `branchId` conditions under the `AND`, which Prisma evaluates as an intersection. This is how the "filter cannot widen the scope" behaviour emerges without an explicit check. The story set captures the observable result (empty result when the filter points outside the scope) rather than the mechanism. FR-AUD-007, FR-AUD-009, FR-AUD-011, and FR-AUD-014 record the intersection requirement.
- **Scope condition ordering:** the scope condition is added to `conditions` first (in the `switch`), and the user filters are appended after. The `AND` order does not affect the result; the intersection is symmetric. The story set does not depend on the ordering.
- **`entityType` filter on finance and inventory scopes:** when a `FINANCE_MANAGER` supplies `entityType = EXPENSE`, the query has `{ entityType: { in: financialEntityTypes } }` from the scope and `{ entityType: EXPENSE }` from the filter. Both conditions apply to the same field, so the result is the intersection: only `EXPENSE` rows that are also in `financialEntityTypes`. Since `EXPENSE` is in `financialEntityTypes`, the intersection is `EXPENSE` rows. When the `FINANCE_MANAGER` supplies `entityType = USER`, the query has `{ entityType: { in: financialEntityTypes } }` and `{ entityType: USER }`. `USER` is not in `financialEntityTypes`, so the intersection is empty. US-AUD-002 AC2 and AC3 and S-AUD-004 capture this. The same logic applies to the `INVENTORY_MANAGER` scope.
- **`action` filter on finance and inventory scopes:** the `action` filter is not scoped by the finance or inventory entity types. A `FINANCE_MANAGER` who submits `action = CREATE` sees only `CREATE` rows whose `entityType` is in the finance scope. The `action` filter is applied as a user filter on the same `conditions` array and intersects with the entity-type scope.
- **`userId`, `branchId`, `projectId`, `startDate`, and `endDate` filters on all scopes:** these filters intersect with the caller's authorization scope. A `BRANCH_MANAGER` who submits `userId = 5` sees only `userId = 5` rows whose `branchId` matches the caller's branch. A `PROJECT_MANAGER` who submits `branchId = 5` sees only `branchId = 5` rows whose `projectId` is in the caller's project scope. The filters never widen the scope.
- **`startDate` and `endDate` semantics:** the `createdAt` filter uses `gte` for `startDate` and `lte` for `endDate`. Both endpoints are inclusive. A `startDate` equal to an `endDate` matches rows whose `createdAt` equals that timestamp exactly (to the millisecond). The story US-AUD-001 AC12 captures the inclusive semantics. If the intent is a date range where `startDate` is at `00:00:00` and `endDate` is at `23:59:59.999`, the caller must supply the time component; the schema accepts any valid date.
- **No `after > before` validation on `startDate`/`endDate`:** unlike `GET /api/financial/expenses`, the `listAuditsQuerySchema` does not reject a `startDate` that is later than `endDate`. A query with `startDate = 2026-12-31` and `endDate = 2026-01-01` produces an empty result rather than a `400`. The story set does not add a validation criterion for this; if a `400` is desired, the schema should add a `.superRefine` check; the story would then add an acceptance criterion.
- **No `PROJECT_MANAGER` scope when `findIdsByManagerId` returns an empty list:** the handler constructs `{ projectId: { in: [] } }` and applies it. Prisma treats `in: []` as matching no rows. The result is `data: []` and `meta.total = 0`. This is the intended behaviour for a `PROJECT_MANAGER` with no assigned projects. US-AUD-005 AC2 and S-AUD-009 capture this.
- **`default` role rejection:** the `list` handler's `switch` has a `default` branch that throws `403` with `You are not authorized to view audit logs`. The route-level `authorize` middleware is expected to restrict the endpoint to `ADMIN`, `FINANCE_MANAGER`, `INVENTORY_MANAGER`, `BRANCH_MANAGER`, and `PROJECT_MANAGER` (per the API specification), so the `default` branch is a second line of defence. FR-AUD-016 and FR-AUD-018 capture the `403` for `HR`, `FIELD_RESEARCHER`, and `DISTRIBUTOR`. If the route-level `authorize` were ever removed, the `default` branch would still reject the caller.
- **No `entityType` breakdown in the response:** the response is a flat list of audit rows. There is no per-`entityType` count or summary. A caller that wants counts must paginate and aggregate on the client. The story set does not add an acceptance criterion for an aggregate because the service does not compute one.
- **No `userId` lookup for the `principalType` field:** the `audit_logs` table has a `principal_type` column (`USER`, `FAMILY`, `DONOR`, `VOLUNTEER`). The `list` handler filters by `userId` but not by `principalType`. A `userId` filter therefore matches rows where `user_id = the supplied id`, regardless of `principal_type`. Since `user_id` is a scalar column without a foreign key, a `userId = 1` filter can match audit rows for a user with id `1`, a family with id `1` (if the family principal type wrote that id), a donor with id `1`, or a volunteer with id `1`. The story set does not add a `principalType` filter because the schema does not expose one. If a `principalType` filter is desired, the schema should add it; the story would then add an acceptance criterion.
- **`AuditAction` and `AuditEntityType` enum values:** the `listAuditsQuerySchema` uses `z.enum(AuditAction)` and `z.enum(AuditEntityType)` to validate the filters. Any value not in the enum is rejected with a `400`. The enum values are defined in `docs/database/schema.md`. US-AUD-001 AC3 and AC5 capture the validation.
- **Audit log immutability:** the `audit` module has no create, update, or delete endpoints. Audit rows are written by `recordAudit` calls from the other modules and are read-only through this module. FR-AUD-020 records this. A client that wants to modify an audit row cannot do so through the API; a direct database write would bypass the application-level immutability, which is a database-permissions concern outside this module's scope.
- **`list` handler does not write its own audit row:** reading the audit log is not audited. A `FINANCE_MANAGER` reviewing the audit log does not produce a `READ` audit row. The story set does not add an acceptance criterion for a read audit row because the service does not write one. If read access should be audited, the handler should add a `recordAudit` call with an appropriate action (for example `LOGIN` is not appropriate; a new `AuditAction.READ` enum value would be needed); the story would then add an acceptance criterion for the read audit row.
- **`entityType` scope arrays are hardcoded:** the `financialEntityTypes` and `inventoryEntityTypes` arrays in `audit.service.ts` are the source of truth for the finance and inventory scopes. Adding a new `AuditEntityType` value requires updating these arrays for the corresponding role to see the new rows. The story set does not include a story for the scope arrays themselves; if a new `AuditEntityType` is added, the scope arrays should be updated and a story added to cover the new scope. FR-AUD-006 and FR-AUD-008 record the current entity-type sets; the story set should be revised when the sets change.
- **`entityType` scope arrays exclude `USER`, `BRANCH`, `FAMILY`, `FAMILY_MEMBER`, `FAMILY_REQUEST`, `CATEGORY`, `DONOR`, `DONOR_ACCOUNT`, `DONATION`, `VOLUNTEER`, `VOLUNTEER_ASSIGNMENT`, `PROJECT_PARCEL_AID`, `PROJECT_MONETARY_AID`, `PROJECT_MANAGER`:** the finance and inventory scopes do not include these entity types. A `FINANCE_MANAGER` does not see `FAMILY` or `DONOR` rows; an `INVENTORY_MANAGER` does not see `FAMILY` or `CATEGORY` rows. Only `ADMIN` sees the full audit log. This is by design: the finance scope covers financial mutations and the inventory scope covers inventory mutations. If a `FINANCE_MANAGER` should also see `DONATION` rows (which are financial-adjacent but not in `financialEntityTypes`), the array should be updated; the story would then add a corresponding acceptance criterion. The `MONETARY_DONATION` entity type is included in `financialEntityTypes`, while `DONATION` (the parent donation row) is not.
- **`PARCEL_DISTRIBUTION` in `inventoryEntityTypes`:** the `inventoryEntityTypes` array includes `PARCEL_DISTRIBUTION` but not `MONETARY_DISTRIBUTION`. An `INVENTORY_MANAGER` does not see `MONETARY_DISTRIBUTION` rows; a `FINANCE_MANAGER` does. This is consistent with the module ownership: parcel distribution is an inventory operation, monetary distribution is a financial operation.
- **`EXPENSE_CATEGORY` in `financialEntityTypes`:** the `financialEntityTypes` array includes `EXPENSE_CATEGORY` (the `AuditEntityType` value for category changes) but the `audit_logs` table's `entity_type` column is an enum. The category change audit rows (written by the catalog module's category creation/update/delete) are `AuditEntityType.CATEGORY`, not `EXPENSE_CATEGORY`. The `EXPENSE_CATEGORY` value is used for the `expenses` table's category enum in the `AuditEntityType` list. A category created through the catalog module produces a `CATEGORY` audit row, not `EXPENSE_CATEGORY`. The `EXPENSE_CATEGORY` value in `financialEntityTypes` is therefore a forward-looking inclusion for any future `EXPENSE_CATEGORY`-typed audit rows; the story set does not depend on it. If no `EXPENSE_CATEGORY` audit rows are ever written, the inclusion is a no-op.

---

## Change log

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-14 | — | Initial audit module functional requirements. Five stories, nine scenarios, twenty FRs covering the audit log listing with per-role authorization scope (`ADMIN` unscoped, `FINANCE_MANAGER` financial entity types, `INVENTORY_MANAGER` inventory entity types, `BRANCH_MANAGER` branch scope, `PROJECT_MANAGER` project scope), filter validation, AND-filter semantics, and scope-intersection behaviour. |