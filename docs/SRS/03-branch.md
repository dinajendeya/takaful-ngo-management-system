# Branches — Functional Requirements

**Module:** `src/modules/branches/`
**Submodules:** `branches`
**Endpoints covered:** 7 (see `docs/API-specification.md`)
**Authorization reference:** `docs/authorization.md` §4.2
**Stories:** 8 · **Scenarios:** 5 · **FRs:** 20

---

## 3.3.1 User Stories (with acceptance criteria)

### Branch management (`/api/branches`)

#### US-BR-001: Admin creates a branch

**As an** `ADMIN` user
**I want** to create a branch
**So that** families, inventories, users, and distributions can be associated with it

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and a valid payload (`name`, `governorate`, optional `address`, optional `phone`), when the user submits `POST /api/branches`, then the response is `201` with the created branch and `isActive = true`.
- AC2: Given a successful creation, when the response is returned, then an audit row with `action = CREATE` and `entityType = BRANCH` is written in the same transaction, with `branchId` set to the new branch's id.
- AC3: Given a `name` that already exists on another branch, when the request is processed, then the response is `409` with the message `Branch with this name already exists` and no branch is created.
- AC4: Given a `name` shorter than 3 characters or longer than 150 characters, when the request is validated, then the response is `400` with a validation error on the `name` field.
- AC5: Given a `governorate` that is not one of the `GazaGovernorate` enum values (`NORTH_GAZA`, `GAZA`, `DEIR_AL_BALAH`, `KHAN_YOUNIS`, `RAFAH`), when the request is validated, then the response is `400` with a validation error on the `governorate` field.
- AC6: Given an `address` longer than 500 characters, when the request is validated, then the response is `400` with a validation error on the `address` field.
- AC7: Given a `phone` that does not match the Palestinian mobile format `^(\+970|0)?5\d{8}$`, when the request is validated, then the response is `400` with a validation error on the `phone` field.
- AC8: Given a non-`ADMIN` authenticated staff user, when the user submits `POST /api/branches`, then the response is `403`.
- AC9: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-BR-001, FR-BR-002, FR-BR-003  
**Endpoints:** `POST /api/branches`  
**Tests:** `tests/modules/branches/create.test.ts`

##### Scenario S-BR-001: Creating a branch with a duplicate name is refused

**Given** an authenticated `ADMIN` user  
**And** a branch already exists with name `Gaza Central`  
**When** the user submits `POST /api/branches` with `name = "Gaza Central"` and an otherwise valid payload  
**Then** the response is `409` with the message `Branch with this name already exists`  
**And** no branch is created  
**And** no audit row is written

**Traceability:** FR-BR-003  
**Tests:** `tests/modules/branches/create-duplicate-name.test.ts`

---

#### US-BR-002: Admin or branch manager lists branches

**As an** `ADMIN` or `BRANCH_MANAGER` user
**I want** to list branches with filters and pagination
**So that** I can browse the branch directory

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user, when the user submits `GET /api/branches` with no query parameters, then the response is `200` with `data` containing up to 20 basic branch records (no related collections) and `meta` containing `{ page: 1, limit: 20, total, totalPages }`.
- AC2: Given the `search` query parameter, when the `ADMIN` user submits `GET /api/branches?search=gaza`, then `data` contains only branches whose searchable fields match `gaza` and `meta.total` reflects the filtered count.
- AC3: Given the `governorate` query parameter, when the `ADMIN` user submits `GET /api/branches?governorate=GAZA`, then `data` contains only branches in the `GAZA` governorate.
- AC4: Given the `isActive` query parameter, when the `ADMIN` user submits `GET /api/branches?isActive=false`, then `data` contains only inactive branches.
- AC5: Given the `isActive` query parameter with a value other than `true` or `false`, when the request is validated, then the response is `400` with a validation error on the `isActive` field.
- AC6: Given a `page` and `limit` in the query, when the user submits `GET /api/branches?page=2&limit=10`, then `data` contains the second page of up to 10 branches and `meta.page` is `2`.
- AC7: Given a `limit` greater than 100, when the request is validated, then the response is `400` with a validation error on the `limit` field.
- AC8: Given an authenticated `BRANCH_MANAGER` with a valid assigned `branchId`, when the user submits `GET /api/branches`, then `data` contains basic branch records only, with each branch ID present and no related collections.
- AC9: Given a `BRANCH_MANAGER` whose access token has no valid `branchId`, when the user submits `GET /api/branches`, then the response is `403`.
- AC10: Given a non-`ADMIN`, non-`BRANCH_MANAGER` authenticated staff user, when the user submits `GET /api/branches`, then the response is `403`.
- AC11: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-BR-004, FR-BR-005, FR-BR-006, FR-BR-007, FR-BR-018  
**Endpoints:** `GET /api/branches`  
**Tests:** `tests/modules/branches/list.test.ts`

##### Scenario S-BR-002: Branch manager lists lightweight branch summaries

**Given** an authenticated `BRANCH_MANAGER` whose `branchId` is `B1`  
**And** branches `B1` and `B2` exist  
**When** the user submits `GET /api/branches`  
**Then** the response is `200`  
**And** both `data` entries include their `id` and basic branch fields  
**And** neither entry loads or includes related collections  
**And** `meta.total` reflects both branches

**Traceability:** FR-BR-006  
**Tests:** `tests/modules/branches/list-manager-visibility.test.ts`

##### Scenario S-BR-003: Branch manager without a valid branch assignment is denied

**Given** an authenticated `BRANCH_MANAGER` whose access token has no valid `branchId`  
**When** the user submits `GET /api/branches`  
**Then** the response is `403`

**Traceability:** FR-BR-018  
**Tests:** `tests/modules/branches/integration/branch-read.integration.test.ts`, `tests/common/policies/branch.policy.unit.test.ts`

---

#### US-BR-003: Admin or branch manager reads a single branch

**As an** `ADMIN` or `BRANCH_MANAGER` user
**I want** to read a single branch
**So that** I can view the branch's details

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and an existing branch id, when the user submits `GET /api/branches/{branchId}`, then the response is `200` with the basic branch record and no related collections.
- AC2: Given an authenticated `BRANCH_MANAGER` with a valid assigned `branchId`, when the user submits `GET /api/branches/{branchId}` for an existing branch, then the response is `200` with the basic branch record, including its ID, and no related collections.
- AC3: Given a `BRANCH_MANAGER` whose assigned `branchId` is missing or invalid, when the user submits `GET /api/branches/{branchId}`, then the response is `403`.
- AC4: Given a `BRANCH_MANAGER` whose access token has no valid `branchId`, when the user submits `GET /api/branches/{branchId}`, then the response is `403`.
- AC5: Given a `{branchId}` that does not correspond to any branch, when the request is processed, then the response is `404` with the message `Branch not found`.
- AC6: Given a `{branchId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `branchId` parameter.
- AC7: Given a non-`ADMIN`, non-`BRANCH_MANAGER` authenticated staff user, when the user submits `GET /api/branches/{branchId}`, then the response is `403`.
- AC8: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-BR-008, FR-BR-009  
**Endpoints:** `GET /api/branches/{branchId}`  
**Tests:** `tests/modules/branches/get.test.ts`

---

#### US-BR-004: Admin updates a branch

**As an** `ADMIN` user
**I want** to update a branch's name, governorate, address, or phone
**So that** branch details stay accurate

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and an existing branch id, when the user submits `PATCH /api/branches/{branchId}` with at least one field (`name`, `governorate`, `address`, `phone`), then the response is `200` with the updated branch.
- AC2: Given a successful update, when the response is returned, then an audit row with `action = UPDATE` and `entityType = BRANCH` is written in the same transaction, with `oldValues` containing the previous branch record and `newValues` containing the updated branch record.
- AC3: Given an empty payload (`{}`), when the request is processed, then the response is `200` with the branch unchanged and an audit row written with identical `oldValues` and `newValues`.
- AC4: Given a `name` that already exists on another branch, when the request is processed, then the response is `409` with the message `Branch with this name already exists` and no update is persisted.
- AC5: Given a payload that fails validation on any field (`name` shorter than 3 or longer than 150 characters, invalid `governorate`, `address` longer than 500 characters, invalid `phone`), when the request is validated, then the response is `400` with a validation error on the offending field.
- AC6: Given a `{branchId}` that does not correspond to any branch, when the request is processed, then the response is `404` with the message `Branch not found`.
- AC7: Given a `{branchId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `branchId` parameter.
- AC8: Given a non-`ADMIN` authenticated staff user, when the user submits `PATCH /api/branches/{branchId}`, then the response is `403`.
- AC9: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-BR-010, FR-BR-011  
**Endpoints:** `PATCH /api/branches/{branchId}`  
**Tests:** `tests/modules/branches/update.test.ts`

##### Scenario S-BR-005: Updating a branch to a duplicate name is refused

**Given** an authenticated `ADMIN` user  
**And** branches `B1` (name `Gaza Central`) and `B2` (name `Rafah North`) exist  
**When** the user submits `PATCH /api/branches/{B2}` with `name = "Gaza Central"`  
**Then** the response is `409` with the message `Branch with this name already exists`  
**And** `B2`'s `name` remains `Rafah North`  
**And** no audit row is written

**Traceability:** FR-BR-011  
**Tests:** `tests/modules/branches/update-duplicate-name.test.ts`

---

#### US-BR-005: Admin activates a branch

**As an** `ADMIN` user
**I want** to activate a branch
**So that** the branch can be used again for new records

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and an existing branch whose `isActive = false`, when the user submits `PATCH /api/branches/{branchId}/activate`, then the response is `200` with the branch record and `isActive = true`.
- AC2: Given a successful activation, when the response is returned, then an audit row with `action = ACTIVATE` and `entityType = BRANCH` is written in the same transaction, with `oldValues` containing the previous branch record and `newValues` containing the updated branch record.
- AC3: Given an `ADMIN` user and a branch whose `isActive` is already `true`, when the user submits `PATCH /api/branches/{branchId}/activate`, then the response is `200` with the branch record unchanged and an audit row written.
- AC4: Given a `{branchId}` that does not correspond to any branch, when the request is processed, then the response is `404` with the message `Branch not found`.
- AC5: Given a `{branchId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `branchId` parameter.
- AC6: Given a non-`ADMIN` authenticated staff user, when the user submits `PATCH /api/branches/{branchId}/activate`, then the response is `403`.
- AC7: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-BR-012, FR-BR-013  
**Endpoints:** `PATCH /api/branches/{branchId}/activate`  
**Tests:** `tests/modules/branches/activate.test.ts`

---

#### US-BR-006: Admin deactivates a branch

**As an** `ADMIN` user
**I want** to deactivate a branch
**So that** the branch is marked inactive without being deleted

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and an existing branch whose `isActive = true`, when the user submits `PATCH /api/branches/{branchId}/deactivate`, then the response is `200` with the branch record and `isActive = false`.
- AC2: Given a successful deactivation, when the response is returned, then an audit row with `action = DEACTIVATE` and `entityType = BRANCH` is written in the same transaction, with `oldValues` containing the previous branch record and `newValues` containing the updated branch record.
- AC3: Given an `ADMIN` user and a branch whose `isActive` is already `false`, when the user submits `PATCH /api/branches/{branchId}/deactivate`, then the response is `200` with the branch record unchanged and an audit row written.
- AC4: Given a `{branchId}` that does not correspond to any branch, when the request is processed, then the response is `404` with the message `Branch not found`.
- AC5: Given a `{branchId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `branchId` parameter.
- AC6: Given a non-`ADMIN` authenticated staff user, when the user submits `PATCH /api/branches/{branchId}/deactivate`, then the response is `403`.
- AC7: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-BR-014, FR-BR-015  
**Endpoints:** `PATCH /api/branches/{branchId}/deactivate`  
**Tests:** `tests/modules/branches/deactivate.test.ts`

---

#### US-BR-007: Branch service is used by the family and inventory modules as a dependency

**As a** developer of a downstream module (`family`, `inventory`, `distribution`)
**I want** the branch module to expose a by-id lookup that returns the raw branch row
**So that** I can validate that a referenced branch exists without going through the HTTP layer

**Acceptance criteria**

- AC1: Given a branch id, when `branchService.findBranchById(id)` is called internally, then it returns the branch row when it exists and `null` when it does not.
- AC2: Given a branch id that is not a positive integer string, when `findBranchById` is called, then it throws the same parse error that `parseId` produces (a 400-class `AppError`).
- AC3: Given an `ADMIN` user, when the family module creates a family with a valid `branchId`, then the branch existence check performed by `findBranchById` succeeds.
- AC4: Given an `ADMIN` user, when the family module creates a family with a `branchId` that does not exist, then the branch existence check performed by `findBranchById` returns `null` and the family module returns `404` with the message `Branch not found`.

**Traceability:** FR-BR-016, FR-BR-017  
**Endpoints:** (internal — no HTTP endpoint)  
**Tests:** `tests/modules/branches/find-by-id.test.ts`

> **Note:** this story documents the internal contract that other modules rely on. It has no HTTP endpoint; the behaviour is observable only through the downstream modules. It is included here so that a change to `findBranchById` is visible as a change to the branch module's functional surface.

---

#### US-BR-008: Admin or branch manager reads branch statistics

**As an** `ADMIN` or `BRANCH_MANAGER` user  
**I want** to read aggregate statistics for a branch  
**So that** I can understand its current service and distribution volume without loading related records

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` and an existing branch, when the user submits `GET /api/branches/{branchId}/statistics`, then the response is `200` with `totalUsers`, `totalFamilies`, `totalInventories`, `totalMonetaryDistributions`, and `totalParcelDistributions`.
- AC2: Given an authenticated `ADMIN`, when the user requests statistics for any existing branch, then access is allowed.
- AC3: Given an authenticated `BRANCH_MANAGER` with a valid assigned `branchId`, when the user requests statistics for that branch, then access is allowed; when requesting another branch's statistics, the response is `403`.
- AC4: Given a `BRANCH_MANAGER` without a valid assigned `branchId`, when the user requests branch statistics, then the response is `403`.
- AC5: Given a branch ID that is not a positive integer string, when the request is validated, then the response is `400`; given a valid ID for a missing branch, then the response is `404` with `Branch not found`.
- AC6: `totalUsers` includes inactive accounts; `totalFamilies` excludes rows with `deletedAt` set but includes all family statuses; `totalInventories` includes only rows where `isActive = true`.
- AC7: Monetary and parcel totals count distribution records with at least one receipt of the corresponding type. Historical recorded distributions remain counted regardless of project or aid status.
- AC8: Statistics are served from Redis when cached (60-second TTL); on cache miss, Prisma count queries provide the result and Redis is refreshed. Prisma remains the persistent source of truth.

**Traceability:** FR-BR-019, FR-BR-020, FR-BR-021  
**Endpoints:** `GET /api/branches/{branchId}/statistics`  
**Tests:** `tests/modules/branches/integration/branch-statistics.integration.test.ts`, `tests/modules/branches/unit/branch-statistics.repository.unit.test.ts`, `tests/modules/branches/unit/branch-statistics.service.unit.test.ts`, `tests/common/policies/branch.policy.unit.test.ts`

##### Scenario S-BR-004: Branch statistics respect assigned-branch access and record-count rules

**Given** a branch manager assigned to branch `B1`, with users, families, inventories, and recorded distributions in that branch  
**When** the manager requests `GET /api/branches/{B1}/statistics`  
**Then** the response includes the five aggregate counts  
**And** it excludes soft-deleted families and inactive inventories, but includes inactive users and historical recorded distributions  
**And** a request for branch `B2` returns `403`, while an admin may request `B2`

**Traceability:** FR-BR-020, FR-BR-021  
**Tests:** `tests/modules/branches/integration/branch-statistics.integration.test.ts`

---

## 3.3.2 Scenarios for complex flows (Given/When/Then)

| Scenario | Parent story | Summary |
|---|---|---|
| S-BR-001 | US-BR-001 | Creating a branch with a duplicate name is refused |
| S-BR-002 | US-BR-002 | Branch manager lists lightweight branch summaries |
| S-BR-003 | US-BR-002 | Branch manager without a valid branch assignment is denied |
| S-BR-004 | US-BR-008 | Branch statistics respect assigned-branch access and record-count rules |
| S-BR-005 | US-BR-004 | Updating a branch to a duplicate name is refused |

---

## 3.3.3 Traceability Table (FR-ID ↔ story ↔ endpoint ↔ test)

| FR-ID | Story | Endpoints | Tests |
|---|---|---|---|
| FR-BR-001 | US-BR-001 | `POST /api/branches` | `tests/modules/branches/create.test.ts` |
| FR-BR-002 | US-BR-001 | `POST /api/branches` | `tests/modules/branches/create.test.ts` |
| FR-BR-003 | US-BR-001 | `POST /api/branches` | `tests/modules/branches/create.test.ts`, `tests/modules/branches/create-duplicate-name.test.ts` |
| FR-BR-004 | US-BR-002 | `GET /api/branches` | `tests/modules/branches/list.test.ts` |
| FR-BR-005 | US-BR-002 | `GET /api/branches` | `tests/modules/branches/list.test.ts` |
| FR-BR-006 | US-BR-002 | `GET /api/branches` | `tests/modules/branches/list.test.ts`, `tests/modules/branches/list-manager-visibility.test.ts` |
| FR-BR-007 | US-BR-002 | `GET /api/branches` | `tests/modules/branches/integration/branch-read.integration.test.ts`, `tests/common/policies/branch.policy.unit.test.ts` |
| FR-BR-008 | US-BR-003 | `GET /api/branches/{branchId}` | `tests/modules/branches/get.test.ts` |
| FR-BR-009 | US-BR-003 | `GET /api/branches/{branchId}` | `tests/modules/branches/get.test.ts` |
| FR-BR-010 | US-BR-004 | `PATCH /api/branches/{branchId}` | `tests/modules/branches/update.test.ts` |
| FR-BR-011 | US-BR-004 | `PATCH /api/branches/{branchId}` | `tests/modules/branches/update.test.ts`, `tests/modules/branches/update-duplicate-name.test.ts` |
| FR-BR-012 | US-BR-005 | `PATCH /api/branches/{branchId}/activate` | `tests/modules/branches/activate.test.ts` |
| FR-BR-013 | US-BR-005 | `PATCH /api/branches/{branchId}/activate` | `tests/modules/branches/activate.test.ts` |
| FR-BR-014 | US-BR-006 | `PATCH /api/branches/{branchId}/deactivate` | `tests/modules/branches/deactivate.test.ts` |
| FR-BR-015 | US-BR-006 | `PATCH /api/branches/{branchId}/deactivate` | `tests/modules/branches/deactivate.test.ts` |
| FR-BR-016 | US-BR-007 | (internal — no HTTP endpoint) | `tests/modules/branches/find-by-id.test.ts` |
| FR-BR-017 | US-BR-007 | (internal — no HTTP endpoint) | `tests/modules/branches/find-by-id.test.ts` |
| FR-BR-018 | US-BR-002, US-BR-003 | `GET /api/branches`, `GET /api/branches/{branchId}` | `tests/modules/branches/integration/branch-read.integration.test.ts`, `tests/common/policies/branch.policy.unit.test.ts` |
| FR-BR-019 | US-BR-002, US-BR-003 | `GET /api/branches`, `GET /api/branches/{branchId}` | `tests/modules/branches/integration/branch-read.integration.test.ts` |
| FR-BR-020 | US-BR-008 | `GET /api/branches/{branchId}/statistics` | `tests/modules/branches/integration/branch-statistics.integration.test.ts`, `tests/modules/branches/unit/branch-statistics.repository.unit.test.ts`, `tests/modules/branches/unit/branch-statistics.service.unit.test.ts` |
| FR-BR-021 | US-BR-008 | `GET /api/branches/{branchId}/statistics` | `tests/modules/branches/integration/branch-statistics.integration.test.ts`, `tests/common/policies/branch.policy.unit.test.ts` |

---

## 3.3.4 Functional Requirements (reference list)

| FR-ID | Requirement |
|---|---|
| FR-BR-001 | The system shall allow only `ADMIN` to create a branch. |
| FR-BR-002 | The system shall validate the branch creation payload (`name` 3–150 characters, valid `GazaGovernorate` value, `address` up to 500 characters, `phone` matching the Palestinian mobile format), and on success shall write an audit row with `action = CREATE` and `entityType = BRANCH` in the same transaction. |
| FR-BR-003 | The system shall reject branch creation when a branch with the same `name` already exists, returning `409` with the message `Branch with this name already exists`. |
| FR-BR-004 | The system shall list branches with pagination (`page` default 1, `limit` default 20, maximum 100), `search`, `governorate`, and `isActive` filters. |
| FR-BR-005 | The system shall return only basic branch fields, without loading related collections, to `ADMIN` for every branch in the list response. |
| FR-BR-006 | The system shall return only basic branch fields, including each branch's `id`, when the caller is a `BRANCH_MANAGER` with a valid assigned branch. |
| FR-BR-007 | The system shall reject a `BRANCH_MANAGER` branch-list request with `403` when the caller has no valid branch assignment. |
| FR-BR-008 | The system shall return only basic branch fields, including the branch `id`, to `ADMIN` or a `BRANCH_MANAGER` with a valid assigned branch, and `404` when no branch exists for the id. |
| FR-BR-009 | The system shall accept only positive integer strings for the `{branchId}` path parameter and shall return `400` for any other value. |
| FR-BR-010 | The system shall allow only `ADMIN` to update a branch's `name`, `governorate`, `address`, or `phone`, and on success shall write an audit row with `action = UPDATE` and `entityType = BRANCH`, with `oldValues` and `newValues`. |
| FR-BR-011 | The system shall reject a branch update when the new `name` already belongs to another branch, returning `409` with the message `Branch with this name already exists`. |
| FR-BR-012 | The system shall allow only `ADMIN` to activate a branch, setting `isActive = true` and writing an audit row with `action = ACTIVATE` and `entityType = BRANCH`. |
| FR-BR-013 | The system shall allow activation of an already-active branch without error, writing the audit row regardless. |
| FR-BR-014 | The system shall allow only `ADMIN` to deactivate a branch, setting `isActive = false` and writing an audit row with `action = DEACTIVATE` and `entityType = BRANCH`. |
| FR-BR-015 | The system shall allow deactivation of an already-inactive branch without error, writing the audit row regardless. |
| FR-BR-016 | The system shall expose a branch lookup by id that returns the raw branch row when it exists and `null` when it does not, for use by downstream modules. |
| FR-BR-017 | The system shall reject a `findBranchById` call with an invalid branch id (not a positive integer string) using the same parse error behaviour as other path-parameter lookups. |
| FR-BR-018 | The system shall deny branch-list and single-branch requests with `403` when the authenticated `BRANCH_MANAGER` has no valid branch assignment. Every `BRANCH_MANAGER` account shall be assigned to an existing branch. |
| FR-BR-019 | The system shall keep `GET /api/branches` and `GET /api/branches/{branchId}` lightweight by returning basic branch information only and not loading related collections. |
| FR-BR-020 | The system shall provide branch statistics using counts: all users including inactive accounts; families where `deletedAt` is null, regardless of status; active inventories only; and recorded distribution events having at least one receipt of the corresponding type, including historical records. It shall cache statistics in Redis for 60 seconds and use Prisma as the persistent source. |
| FR-BR-021 | The system shall allow `ADMIN` to request statistics for any branch and allow `BRANCH_MANAGER` to request statistics only for the assigned branch, returning `403` otherwise. |

---

## 3.3.5 Known gaps and notes

- **Statistics semantics:** distribution totals count distribution records with at least one linked receipt of the corresponding type, not the number of receipts. Distribution records have no cancellation/deletion status, so recorded history remains included even when a related project or aid is cancelled.
- **Branch read payloads:** list and by-id responses include basic scalar branch information and the branch ID for both roles; they intentionally exclude related collections. Statistics are exposed separately at `GET /api/branches/{branchId}/statistics`.
- **`updateBranchSchema` allows an empty payload:** `createBranchSchema.partial()` produces a schema that accepts `{}`. The service writes an audit row for the no-op update. If a `400` on empty payload is desired, the schema should add a `.refine((data) => Object.keys(data).length > 0, ...)` check; the current behaviour is documented in US-BR-004 AC3 so that tests reflect what the code does.
- **`governorate` enum on the wire:** the schema accepts the Prisma enum values (`NORTH_GAZA`, `GAZA`, `DEIR_AL_BALAH`, `KHAN_YOUNIS`, `RAFAH`). The API specification does not enumerate the enum values. If a client-facing alias (for example `north-gaza`) is later introduced, the story should be updated.
- **No delete endpoint:** the API specification lists no `DELETE /api/branches/{branchId}` route. Branch lifecycle is managed by activation and deactivation only. This is captured in FR-BR-012 and FR-BR-014.

---

## Change log

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-14 | — | Initial branches module functional requirements. Seven stories, four scenarios, seventeen FRs covering branch creation, listing with visibility scoping for `BRANCH_MANAGER`, single-branch reads, updates, activation, deactivation, and the internal `findBranchById` contract used by downstream modules. |
| 1.1 | — | — | Documented lightweight branch reads and the cached statistics endpoint, including count semantics and role/branch access. Eight stories, five scenarios, and twenty FRs. |