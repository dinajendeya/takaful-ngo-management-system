# Volunteers — Functional Requirements

**Module:** `src/modules/volunteers/`
**Submodules:** `volunteers`
**Endpoints covered:** 7 (see `docs/API-specification.md`)
**Authorization reference:** `docs/authorization.md` §4.12
**Stories:** 7 · **Scenarios:** 12 · **FRs:** 30

---

## 3.12.1 User Stories (with acceptance criteria)

### Volunteer application (`/api/volunteers/apply`)

#### US-VOL-001 — Public user applies to become a volunteer

**As a** public user
**I want** to apply to become a volunteer
**So that** the organization can review my application

**Acceptance criteria**

- AC1: Given a valid payload (`fullName`, `email`, `phone`, optional `skills`), when the client submits `POST /api/volunteers/apply`, then the response is `201` with the created volunteer whose `status = PENDING`.
- AC2: Given a successful application, when the response is returned, then an audit row with `action = CREATE`, `entityType = VOLUNTEER`, and `entityId = volunteer.id` is written in the same transaction, with `newValues` containing the volunteer record.
- AC3: Given an `email` that already belongs to another volunteer, when the request is processed, then the response is `409` with the message `A volunteer with this email already exists` and no volunteer is created.
- AC4: Given an `email` that is not a valid email address or is longer than 255 characters, when the request is validated, then the response is `400` with a validation error on the `email` field.
- AC5: Given a `fullName` shorter than 1 character or longer than 150 characters, when the request is validated, then the response is `400` with a validation error on the `fullName` field.
- AC6: Given a `phone` shorter than 5 characters or longer than 30 characters, when the request is validated, then the response is `400` with a validation error on the `phone` field.
- AC7: Given a `skills` string longer than 5000 characters, when the request is validated, then the response is `400` with a validation error on the `skills` field.

**Traceability:** FR-VOL-001, FR-VOL-002, FR-VOL-003
**Endpoints:** `POST /api/volunteers/apply`
**Tests:** `tests/modules/volunteers/apply.test.ts`

##### Scenario S-VOL-001 — Applying with a duplicate email is refused

**Given** a volunteer already exists with `email = "volunteer@example.com"`
**When** the client submits `POST /api/volunteers/apply` with `email = "volunteer@example.com"` and an otherwise valid payload
**Then** the response is `409` with the message `A volunteer with this email already exists`
**And** no volunteer is created
**And** no audit row is written

**Traceability:** FR-VOL-003
**Tests:** `tests/modules/volunteers/apply-duplicate-email.test.ts`

---

#### US-VOL-002 — Public user cancels their pending volunteer application

**As a** public user
**I want** to cancel my pending volunteer application
**So that** I can withdraw it before review

**Acceptance criteria**

- AC1: Given a volunteer whose `status = PENDING` and a matching `email` in the payload, when the client submits `PATCH /api/volunteers/{volunteerId}/cancel` with a valid payload (`email`), then the response is `200` with the updated volunteer whose `status = CANCELLED`.
- AC2: Given a successful cancellation, when the response is returned, then an audit row with `action = CANCEL`, `entityType = VOLUNTEER`, and `entityId = volunteer.id` is written in the same transaction, with `oldValues` containing `{ status: "PENDING" }` and `newValues` containing `{ status: "CANCELLED" }`.
- AC3: Given a volunteer whose `email` does not match the payload's `email`, when the client submits `PATCH /api/volunteers/{volunteerId}/cancel`, then the response is `403` with the message `Forbidden` and no cancellation is performed.
- AC4: Given a volunteer whose `status` is not `PENDING` (for example `APPROVED`, `REJECTED`, or already `CANCELLED`), when the client submits `PATCH /api/volunteers/{volunteerId}/cancel`, then the response is `400` with the message `Only pending volunteer applications can be cancelled` and no cancellation is performed.
- AC5: Given a `{volunteerId}` that does not correspond to any volunteer, when the request is processed, then the response is `404` with the message `Volunteer not found`.
- AC6: Given a `{volunteerId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `volunteerId` parameter.
- AC7: Given an `email` that is missing or not a valid email address, when the request is validated, then the response is `400` with a validation error on the `email` field.

**Traceability:** FR-VOL-004, FR-VOL-005, FR-VOL-006, FR-VOL-007
**Endpoints:** `PATCH /api/volunteers/{volunteerId}/cancel`
**Tests:** `tests/modules/volunteers/cancel.test.ts`

##### Scenario S-VOL-002 — Cancelling an already-approved application is refused

**Given** a volunteer whose `status = APPROVED`
**When** the client submits `PATCH /api/volunteers/{volunteerId}/cancel` with the volunteer's `email`
**Then** the response is `400` with the message `Only pending volunteer applications can be cancelled`
**And** the volunteer's `status` remains `APPROVED`
**And** no audit row is written

**Traceability:** FR-VOL-006
**Tests:** `tests/modules/volunteers/cancel-non-pending.test.ts`

##### Scenario S-VOL-003 — Cancelling a volunteer with a mismatched email is refused

**Given** a volunteer whose `status = PENDING` and `email = "volunteer@example.com"`
**When** the client submits `PATCH /api/volunteers/{volunteerId}/cancel` with `email = "other@example.com"`
**Then** the response is `403` with the message `Forbidden`
**And** the volunteer's `status` remains `PENDING`
**And** no audit row is written

**Traceability:** FR-VOL-005
**Tests:** `tests/modules/volunteers/cancel-email-mismatch.test.ts`

---

### Volunteer review (`/api/volunteers/{volunteerId}/review`)

#### US-VOL-003 — Admin or HR reviews a pending volunteer application

**As an** `ADMIN` or `HR` user
**I want** to approve or reject a pending volunteer application
**So that** the volunteer can be assigned to projects (if approved) or the application can be closed (if rejected)

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `HR` user, a pending volunteer, and a valid payload (`status` of `APPROVED` or `REJECTED`, optional `rejectionReason`), when the user submits `PATCH /api/volunteers/{volunteerId}/review`, then the response is `200` with the updated volunteer whose `status` matches the payload, `reviewedById` set to the acting user's id, and `reviewedAt` set to the current timestamp.
- AC2: Given a successful review, when the response is returned, then an audit row with `action = APPROVE` (when `status = APPROVED`) or `action = REJECT` (when `status = REJECTED`), `entityType = VOLUNTEER`, and `entityId = volunteer.id` is written in the same transaction, with `oldValues` containing the previous volunteer record and `newValues` containing the updated volunteer record.
- AC3: Given a volunteer whose `status` is not `PENDING` (for example `APPROVED`, `REJECTED`, or `CANCELLED`), when the user submits `PATCH /api/volunteers/{volunteerId}/review`, then the response is `400` with the message `Only pending volunteers can be reviewed` and no review is persisted.
- AC4: Given a `{volunteerId}` that does not correspond to any volunteer, when the request is processed, then the response is `404` with the message `Volunteer not found`.
- AC5: Given a payload whose `status` is not `APPROVED` or `REJECTED`, when the request is validated, then the response is `400` with a validation error on the `status` field.
- AC6: Given a `rejectionReason` longer than 5000 characters, when the request is validated, then the response is `400` with a validation error on the `rejectionReason` field.
- AC7: Given a non-`ADMIN`, non-`HR` authenticated staff user, when the user submits `PATCH /api/volunteers/{volunteerId}/review`, then the response is `403`.
- AC8: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-VOL-008, FR-VOL-009, FR-VOL-010, FR-VOL-011
**Endpoints:** `PATCH /api/volunteers/{volunteerId}/review`
**Tests:** `tests/modules/volunteers/review.test.ts`

##### Scenario S-VOL-004 — Reviewing an already-approved volunteer is refused

**Given** an authenticated `ADMIN` user
**And** a volunteer whose `status = APPROVED`
**When** the user submits `PATCH /api/volunteers/{volunteerId}/review` with `status = REJECTED`
**Then** the response is `400` with the message `Only pending volunteers can be reviewed`
**And** the volunteer's `status` remains `APPROVED`
**And** no audit row is written

**Traceability:** FR-VOL-010
**Tests:** `tests/modules/volunteers/review-non-pending.test.ts`

##### Scenario S-VOL-005 — Approving a pending volunteer writes an APPROVE audit row

**Given** an authenticated `HR` user
**And** a volunteer whose `status = PENDING`
**When** the user submits `PATCH /api/volunteers/{volunteerId}/review` with `status = APPROVED`
**Then** the response is `200`
**And** the volunteer's `status` becomes `APPROVED`
**And** the volunteer's `reviewedById` is set to the acting user's id
**And** the volunteer's `reviewedAt` is set to the current timestamp
**And** an audit row with `action = APPROVE`, `entityType = VOLUNTEER`, and `entityId = volunteer.id` is written with `oldValues` containing the previous volunteer record and `newValues` containing the updated volunteer record

**Traceability:** FR-VOL-008, FR-VOL-009
**Tests:** `tests/modules/volunteers/review-approve.test.ts`

##### Scenario S-VOL-006 — Rejecting a pending volunteer writes a REJECT audit row

**Given** an authenticated `ADMIN` user
**And** a volunteer whose `status = PENDING`
**When** the user submits `PATCH /api/volunteers/{volunteerId}/review` with `status = REJECTED` and `rejectionReason = "Not enough relevant experience"`
**Then** the response is `200`
**And** the volunteer's `status` becomes `REJECTED`
**And** the volunteer's `rejectionReason` is set to `"Not enough relevant experience"`
**And** an audit row with `action = REJECT`, `entityType = VOLUNTEER`, and `entityId = volunteer.id` is written

**Traceability:** FR-VOL-008, FR-VOL-009
**Tests:** `tests/modules/volunteers/review-reject.test.ts`

---

### Volunteer assignment (`/api/volunteers/{volunteerId}/assign`)

#### US-VOL-004 — Admin, HR, or project manager assigns an approved volunteer to an active project

**As an** `ADMIN`, `HR`, or `PROJECT_MANAGER` user
**I want** to assign an approved volunteer to an active project
**So that** the volunteer can contribute to the project

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN`, `HR`, or `PROJECT_MANAGER` user, an approved volunteer, an active project, and a valid payload (`projectId`), when the user submits `POST /api/volunteers/{volunteerId}/assign`, then the response is `201` with the created volunteer assignment whose `assignedById` is the acting user's id.
- AC2: Given a successful assignment, when the response is returned, then an audit row with `action = ASSIGN`, `entityType = VOLUNTEER_ASSIGNMENT`, `entityId = assignment.id`, `projectId = project.id`, and `newValues` containing the assignment record is written in the same transaction.
- AC3: Given a `{volunteerId}` that does not correspond to any volunteer, when the request is processed, then the response is `404` with the message `Volunteer not found`.
- AC4: Given a volunteer whose `status` is not `APPROVED` (for example `PENDING`, `REJECTED`, or `CANCELLED`), when the user submits `POST /api/volunteers/{volunteerId}/assign`, then the response is `400` with the message `Only approved volunteers can be assigned`.
- AC5: Given a `projectId` that does not correspond to any project, when the request is processed, then the response is `404` with the message `Project not found`.
- AC6: Given a project whose `status` is not `ACTIVE` (for example `DRAFT`, `COMPLETED`, or `CANCELLED`), when the user submits `POST /api/volunteers/{volunteerId}/assign`, then the response is `400` with the message `Volunteers can only be assigned to active projects`.
- AC7: Given an authenticated `PROJECT_MANAGER` whose `id` does not match the project's `projectManagerId`, when the user submits `POST /api/volunteers/{volunteerId}/assign`, then the response is `403` with the message `Forbidden`.
- AC8: Given a volunteer who is already assigned to the project, when the user submits `POST /api/volunteers/{volunteerId}/assign`, then the response is `409` with the message `Volunteer is already assigned to this project` and no assignment is created.
- AC9: Given a `{volunteerId}` or `projectId` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the offending field.
- AC10: Given a non-`ADMIN`, non-`HR`, non-`PROJECT_MANAGER` authenticated staff user, when the user submits `POST /api/volunteers/{volunteerId}/assign`, then the response is `403`.
- AC11: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-VOL-012, FR-VOL-013, FR-VOL-014, FR-VOL-015, FR-VOL-016, FR-VOL-017
**Endpoints:** `POST /api/volunteers/{volunteerId}/assign`
**Tests:** `tests/modules/volunteers/assign.test.ts`

##### Scenario S-VOL-007 — Assigning a volunteer who is not approved is refused

**Given** an authenticated `ADMIN` user
**And** a volunteer whose `status = PENDING`
**And** an active project `PR1`
**When** the user submits `POST /api/volunteers/{volunteerId}/assign` with `projectId = PR1`
**Then** the response is `400` with the message `Only approved volunteers can be assigned`
**And** no assignment is created
**And** no audit row is written

**Traceability:** FR-VOL-015
**Tests:** `tests/modules/volunteers/assign-volunteer-not-approved.test.ts`

##### Scenario S-VOL-008 — Assigning a volunteer to an inactive project is refused

**Given** an authenticated `ADMIN` user
**And** an approved volunteer
**And** a project `PR1` whose `status = DRAFT`
**When** the user submits `POST /api/volunteers/{volunteerId}/assign` with `projectId = PR1`
**Then** the response is `400` with the message `Volunteers can only be assigned to active projects`
**And** no assignment is created
**And** no audit row is written

**Traceability:** FR-VOL-016
**Tests:** `tests/modules/volunteers/assign-project-not-active.test.ts`

##### Scenario S-VOL-009 — Project manager assigns a volunteer to a project they do not manage is refused

**Given** an authenticated `PROJECT_MANAGER` whose `id` is `U1`
**And** an approved volunteer
**And** a project `PR1` whose `projectManagerId = U2` and `status = ACTIVE`
**When** the user submits `POST /api/volunteers/{volunteerId}/assign` with `projectId = PR1`
**Then** the response is `403` with the message `Forbidden`
**And** no assignment is created
**And** no audit row is written

**Traceability:** FR-VOL-017
**Tests:** `tests/modules/volunteers/assign-project-manager-forbidden.test.ts`

##### Scenario S-VOL-010 — Assigning a volunteer who is already assigned to the project is refused

**Given** an authenticated `ADMIN` user
**And** an approved volunteer already assigned to project `PR1`
**When** the user submits `POST /api/volunteers/{volunteerId}/assign` with `projectId = PR1`
**Then** the response is `409` with the message `Volunteer is already assigned to this project`
**And** no assignment is created
**And** no audit row is written

**Traceability:** FR-VOL-018
**Tests:** `tests/modules/volunteers/assign-duplicate.test.ts`

---

### Volunteer stipend (`/api/volunteers/{volunteerId}/pay-stipend`)

#### US-VOL-005 — Admin or finance manager pays a volunteer stipend

**As an** `ADMIN` or `FINANCE_MANAGER` user
**I want** to pay a volunteer stipend from a project fund
**So that** the volunteer is compensated and the project fund balance is reduced accordingly

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `FINANCE_MANAGER` user, an approved volunteer, an active project fund whose project's `status = ACTIVE`, an assignment of the volunteer to that project, and a valid payload (`projectFundId`, `amount` positive, optional `notes`), when the user submits `POST /api/volunteers/{volunteerId}/pay-stipend`, then the response is `201` with the created project expense whose `category = VOLUNTEERS`, `amount = data.amount`, `projectFundId`, `volunteerId`, and `description` containing the volunteer's name and the optional notes.
- AC2: Given a successful payment, when the response is returned, then in a single database transaction: the project fund's `allocatedBalance` and the project fund's financial account's `balance` are reduced by `data.amount`, a `PROJECT_EXPENSE` financial transaction is created with `amount = data.amount`, `currency = financialAccount.currency`, `sourceAccountId = projectFund.financialAccountId`, `projectFundId`, and `projectExpenseId = expense.id`, the project fund's `updated_at` is touched, and an audit row with `action = EXPENSE`, `entityType = VOLUNTEER`, `entityId = volunteer.id`, `projectId = projectFund.projectId`, and `newValues` containing the created expense is written in the same transaction.
- AC3: Given a `{volunteerId}` that does not correspond to any volunteer, when the request is processed, then the response is `404` with the message `Volunteer not found`.
- AC4: Given a volunteer whose `status` is not `APPROVED`, when the user submits `POST /api/volunteers/{volunteerId}/pay-stipend`, then the response is `400` with the message `Only approved volunteers can receive stipends`.
- AC5: Given a `projectFundId` that does not correspond to any project fund, when the request is processed, then the response is `404` with the message `Project fund not found`.
- AC6: Given a project whose `status` is not `ACTIVE`, when the user submits `POST /api/volunteers/{volunteerId}/pay-stipend`, then the response is `400` with the message `Only active projects can pay volunteer stipends`.
- AC7: Given a volunteer who is not assigned to the project fund's project, when the user submits `POST /api/volunteers/{volunteerId}/pay-stipend`, then the response is `400` with the message `Volunteer is not assigned to this project` and no expense is created.
- AC8: Given a project fund whose `allocatedBalance` is less than `data.amount`, when the request is processed, then the response is `400` with the message `Project fund has insufficient allocated funds (<currency>)` and no expense is created.
- AC9: Given a financial account whose `balance` is less than `data.amount`, when the request is processed, then the response is `400` with the message `Financial account has insufficient funds (<currency>)` and no expense is created.
- AC10: Given a financial account whose `isActive = false`, when the request is processed, then the response is `400` with the message `Financial account is inactive` and no expense is created.
- AC11: Given a payload whose `amount` is zero or negative, when the request is validated, then the response is `400` with a validation error on the `amount` field.
- AC12: Given a payload whose `projectFundId` is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `projectFundId` field.
- AC13: Given a payload whose `notes` is longer than 5000 characters, when the request is validated, then the response is `400` with a validation error on the `notes` field.
- AC14: Given a non-`ADMIN`, non-`FINANCE_MANAGER` authenticated staff user, when the user submits `POST /api/volunteers/{volunteerId}/pay-stipend`, then the response is `403`.
- AC15: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-VOL-019, FR-VOL-020, FR-VOL-021, FR-VOL-022, FR-VOL-023, FR-VOL-024, FR-VOL-025, FR-VOL-026, FR-VOL-027
**Endpoints:** `POST /api/volunteers/{volunteerId}/pay-stipend`
**Tests:** `tests/modules/volunteers/pay-stipend.test.ts`

##### Scenario S-VOL-011 — Paying a stipend to a volunteer not assigned to the project is refused

**Given** an authenticated `ADMIN` user
**And** an approved volunteer
**And** an active project fund `F1` for a project `PR1` whose `status = ACTIVE`
**And** the volunteer is not assigned to `PR1`
**When** the user submits `POST /api/volunteers/{volunteerId}/pay-stipend` with `projectFundId = F1` and `amount = 100`
**Then** the response is `400` with the message `Volunteer is not assigned to this project`
**And** no expense is created
**And** the fund balance is unchanged

**Traceability:** FR-VOL-022
**Tests:** `tests/modules/volunteers/pay-stipend-not-assigned.test.ts`

##### Scenario S-VOL-012 — Paying a stipend with insufficient project fund balance is refused

**Given** an authenticated `FINANCE_MANAGER` user
**And** an approved volunteer assigned to project `PR1` whose `status = ACTIVE`
**And** a project fund `F1` for `PR1` with `allocatedBalance = 50` and currency `USD`
**When** the user submits `POST /api/volunteers/{volunteerId}/pay-stipend` with `projectFundId = F1` and `amount = 100`
**Then** the response is `400` with the message `Project fund has insufficient allocated funds (USD)`
**And** no expense is created
**And** `F1`'s `allocatedBalance` remains 50

**Traceability:** FR-VOL-024
**Tests:** `tests/modules/volunteers/pay-stipend-insufficient-fund.test.ts`

---

### Volunteer listing and detail (`/api/volunteers`)

#### US-VOL-006 — Admin, HR, or project manager lists volunteers

**As an** `ADMIN`, `HR`, or `PROJECT_MANAGER` user
**I want** to list volunteers with filters and pagination
**So that** I can browse the volunteer directory

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user, when the user submits `GET /api/volunteers` with no query parameters, then the response is `200` with `data` containing up to 20 volunteers and `meta` containing `{ page: 1, limit: 20, total, totalPages }`.
- AC2: Given the `status` query parameter, when the `ADMIN` user submits `GET /api/volunteers?status=APPROVED`, then `data` contains only volunteers with `status = APPROVED` and `meta.total` reflects the filtered count.
- AC3: Given a `status` that is not one of the `VolunteerStatus` enum values (`PENDING`, `APPROVED`, `REJECTED`, `CANCELLED`), when the request is validated, then the response is `400` with a validation error on the `status` field.
- AC4: Given the `projectId` query parameter, when the `ADMIN` user submits `GET /api/volunteers?projectId=1`, then `data` contains only volunteers assigned to that project and `meta.total` reflects the filtered count.
- AC5: Given a `projectId` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `projectId` field.
- AC6: Given a `page` and `limit` in the query, when the user submits `GET /api/volunteers?page=2&limit=10`, then `data` contains the second page of up to 10 volunteers and `meta.page` is `2`.
- AC7: Given a `limit` greater than 100, when the request is validated, then the response is `400` with a validation error on the `limit` field.
- AC8: Given an authenticated `PROJECT_MANAGER` user, when the user submits `GET /api/volunteers`, then `data` contains only volunteers assigned to projects whose `projectManagerId` matches the caller's `id` and `meta.total` reflects the filtered count.
- AC9: Given an authenticated `HR` user, when the user submits `GET /api/volunteers`, then the response is `200` with the same shape as the `ADMIN` response (no scoping).
- AC10: Given a non-`ADMIN`, non-`HR`, non-`PROJECT_MANAGER` authenticated staff user, when the user submits `GET /api/volunteers`, then the response is `403`.
- AC11: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-VOL-028, FR-VOL-029
**Endpoints:** `GET /api/volunteers`
**Tests:** `tests/modules/volunteers/list.test.ts`

##### Scenario S-VOL-013 — Project manager lists volunteers and sees only their projects' volunteers

**Given** an authenticated `PROJECT_MANAGER` whose `id` is `U1`
**And** a volunteer `V1` assigned to a project whose `projectManagerId = U1`
**And** a volunteer `V2` assigned to a project whose `projectManagerId = U2`
**When** the user submits `GET /api/volunteers`
**Then** the response is `200`
**And** `data` contains `V1` and does not contain `V2`
**And** `meta.total` reflects only volunteers assigned to projects managed by `U1`

**Traceability:** FR-VOL-029
**Tests:** `tests/modules/volunteers/list-project-manager-scoping.test.ts`

---

#### US-VOL-007 — Admin, HR, or project manager reads a single volunteer

**As an** `ADMIN`, `HR`, or `PROJECT_MANAGER` user
**I want** to read a single volunteer
**So that** I can view their details and assignments

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `HR` user and an existing volunteer id, when the user submits `GET /api/volunteers/{volunteerId}`, then the response is `200` with the volunteer record including their assignments.
- AC2: Given an authenticated `PROJECT_MANAGER` whose `id` is `U1`, when the user submits `GET /api/volunteers/{volunteerId}` for a volunteer assigned to a project whose `projectManagerId = U1`, then the response is `200` with the volunteer record scoped to the caller's projects (only assignments to projects managed by `U1` are included).
- AC3: Given an authenticated `PROJECT_MANAGER` whose `id` is `U1`, when the user submits `GET /api/volunteers/{volunteerId}` for a volunteer assigned only to projects whose `projectManagerId != U1`, then the response is `404` with the message `Volunteer not found` (the volunteer is outside the caller's scope).
- AC4: Given a `{volunteerId}` that does not correspond to any volunteer, when the request is processed, then the response is `404` with the message `Volunteer not found`.
- AC5: Given a `{volunteerId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `volunteerId` parameter.
- AC6: Given a non-`ADMIN`, non-`HR`, non-`PROJECT_MANAGER` authenticated staff user, when the user submits `GET /api/volunteers/{volunteerId}`, then the response is `403`.
- AC7: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-VOL-030
**Endpoints:** `GET /api/volunteers/{volunteerId}`
**Tests:** `tests/modules/volunteers/get.test.ts`

##### Scenario S-VOL-014 — Project manager reads a volunteer outside their projects

**Given** an authenticated `PROJECT_MANAGER` whose `id` is `U1`
**And** a volunteer `V2` assigned only to projects whose `projectManagerId = U2`
**When** the user submits `GET /api/volunteers/{V2}`
**Then** the response is `404` with the message `Volunteer not found`

**Traceability:** FR-VOL-030
**Tests:** `tests/modules/volunteers/get-project-manager-out-of-scope.test.ts`

---

## 3.12.2 Scenarios for complex flows (Given/When/Then)

| Scenario | Parent story | Summary |
|---|---|---|
| S-VOL-001 | US-VOL-001 | Applying with a duplicate email is refused |
| S-VOL-002 | US-VOL-002 | Cancelling an already-approved application is refused |
| S-VOL-003 | US-VOL-002 | Cancelling a volunteer with a mismatched email is refused |
| S-VOL-004 | US-VOL-003 | Reviewing an already-approved volunteer is refused |
| S-VOL-005 | US-VOL-003 | Approving a pending volunteer writes an APPROVE audit row |
| S-VOL-006 | US-VOL-003 | Rejecting a pending volunteer writes a REJECT audit row |
| S-VOL-007 | US-VOL-004 | Assigning a volunteer who is not approved is refused |
| S-VOL-008 | US-VOL-004 | Assigning a volunteer to an inactive project is refused |
| S-VOL-009 | US-VOL-004 | Project manager assigns a volunteer to a project they do not manage is refused |
| S-VOL-010 | US-VOL-004 | Assigning a volunteer who is already assigned to the project is refused |
| S-VOL-011 | US-VOL-005 | Paying a stipend to a volunteer not assigned to the project is refused |
| S-VOL-012 | US-VOL-005 | Paying a stipend with insufficient project fund balance is refused |
| S-VOL-013 | US-VOL-006 | Project manager lists volunteers and sees only their projects' volunteers |
| S-VOL-014 | US-VOL-007 | Project manager reads a volunteer outside their projects |

---

## 3.12.3 Traceability Table (FR-ID ↔ story ↔ endpoint ↔ test)

| FR-ID | Story | Endpoints | Tests |
|---|---|---|---|
| FR-VOL-001 | US-VOL-001 | `POST /api/volunteers/apply` | `tests/modules/volunteers/apply.test.ts` |
| FR-VOL-002 | US-VOL-001 | `POST /api/volunteers/apply` | `tests/modules/volunteers/apply.test.ts` |
| FR-VOL-003 | US-VOL-001 | `POST /api/volunteers/apply` | `tests/modules/volunteers/apply.test.ts`, `tests/modules/volunteers/apply-duplicate-email.test.ts` |
| FR-VOL-004 | US-VOL-002 | `PATCH /api/volunteers/{volunteerId}/cancel` | `tests/modules/volunteers/cancel.test.ts` |
| FR-VOL-005 | US-VOL-002 | `PATCH /api/volunteers/{volunteerId}/cancel` | `tests/modules/volunteers/cancel.test.ts`, `tests/modules/volunteers/cancel-email-mismatch.test.ts` |
| FR-VOL-006 | US-VOL-002 | `PATCH /api/volunteers/{volunteerId}/cancel` | `tests/modules/volunteers/cancel.test.ts`, `tests/modules/volunteers/cancel-non-pending.test.ts` |
| FR-VOL-007 | US-VOL-002 | `PATCH /api/volunteers/{volunteerId}/cancel` | `tests/modules/volunteers/cancel.test.ts` |
| FR-VOL-008 | US-VOL-003 | `PATCH /api/volunteers/{volunteerId}/review` | `tests/modules/volunteers/review.test.ts`, `tests/modules/volunteers/review-approve.test.ts`, `tests/modules/volunteers/review-reject.test.ts` |
| FR-VOL-009 | US-VOL-003 | `PATCH /api/volunteers/{volunteerId}/review` | `tests/modules/volunteers/review.test.ts`, `tests/modules/volunteers/review-approve.test.ts`, `tests/modules/volunteers/review-reject.test.ts` |
| FR-VOL-010 | US-VOL-003 | `PATCH /api/volunteers/{volunteerId}/review` | `tests/modules/volunteers/review.test.ts`, `tests/modules/volunteers/review-non-pending.test.ts` |
| FR-VOL-011 | US-VOL-003 | `PATCH /api/volunteers/{volunteerId}/review` | `tests/modules/volunteers/review.test.ts` |
| FR-VOL-012 | US-VOL-004 | `POST /api/volunteers/{volunteerId}/assign` | `tests/modules/volunteers/assign.test.ts` |
| FR-VOL-013 | US-VOL-004 | `POST /api/volunteers/{volunteerId}/assign` | `tests/modules/volunteers/assign.test.ts` |
| FR-VOL-014 | US-VOL-004 | `POST /api/volunteers/{volunteerId}/assign` | `tests/modules/volunteers/assign.test.ts` |
| FR-VOL-015 | US-VOL-004 | `POST /api/volunteers/{volunteerId}/assign` | `tests/modules/volunteers/assign.test.ts`, `tests/modules/volunteers/assign-volunteer-not-approved.test.ts` |
| FR-VOL-016 | US-VOL-004 | `POST /api/volunteers/{volunteerId}/assign` | `tests/modules/volunteers/assign.test.ts`, `tests/modules/volunteers/assign-project-not-active.test.ts` |
| FR-VOL-017 | US-VOL-004 | `POST /api/volunteers/{volunteerId}/assign` | `tests/modules/volunteers/assign.test.ts`, `tests/modules/volunteers/assign-project-manager-forbidden.test.ts` |
| FR-VOL-018 | US-VOL-004 | `POST /api/volunteers/{volunteerId}/assign` | `tests/modules/volunteers/assign.test.ts`, `tests/modules/volunteers/assign-duplicate.test.ts` |
| FR-VOL-019 | US-VOL-005 | `POST /api/volunteers/{volunteerId}/pay-stipend` | `tests/modules/volunteers/pay-stipend.test.ts` |
| FR-VOL-020 | US-VOL-005 | `POST /api/volunteers/{volunteerId}/pay-stipend` | `tests/modules/volunteers/pay-stipend.test.ts` |
| FR-VOL-021 | US-VOL-005 | `POST /api/volunteers/{volunteerId}/pay-stipend` | `tests/modules/volunteers/pay-stipend.test.ts` |
| FR-VOL-022 | US-VOL-005 | `POST /api/volunteers/{volunteerId}/pay-stipend` | `tests/modules/volunteers/pay-stipend.test.ts`, `tests/modules/volunteers/pay-stipend-not-assigned.test.ts` |
| FR-VOL-023 | US-VOL-005 | `POST /api/volunteers/{volunteerId}/pay-stipend` | `tests/modules/volunteers/pay-stipend.test.ts` |
| FR-VOL-024 | US-VOL-005 | `POST /api/volunteers/{volunteerId}/pay-stipend` | `tests/modules/volunteers/pay-stipend.test.ts`, `tests/modules/volunteers/pay-stipend-insufficient-fund.test.ts` |
| FR-VOL-025 | US-VOL-005 | `POST /api/volunteers/{volunteerId}/pay-stipend` | `tests/modules/volunteers/pay-stipend.test.ts` |
| FR-VOL-026 | US-VOL-005 | `POST /api/volunteers/{volunteerId}/pay-stipend` | `tests/modules/volunteers/pay-stipend.test.ts` |
| FR-VOL-027 | US-VOL-005 | `POST /api/volunteers/{volunteerId}/pay-stipend` | `tests/modules/volunteers/pay-stipend.test.ts` |
| FR-VOL-028 | US-VOL-006 | `GET /api/volunteers` | `tests/modules/volunteers/list.test.ts` |
| FR-VOL-029 | US-VOL-006 | `GET /api/volunteers` | `tests/modules/volunteers/list.test.ts`, `tests/modules/volunteers/list-project-manager-scoping.test.ts` |
| FR-VOL-030 | US-VOL-007 | `GET /api/volunteers/{volunteerId}` | `tests/modules/volunteers/get.test.ts`, `tests/modules/volunteers/get-project-manager-out-of-scope.test.ts` |

---

## 3.12.4 Functional Requirements (reference list)

| FR-ID | Requirement |
|---|---|
| FR-VOL-001 | The system shall allow a public user to apply to become a volunteer via `POST /api/volunteers/apply` and shall set the created volunteer's `status` to `PENDING`. |
| FR-VOL-002 | The system shall write an audit row with `action = CREATE`, `entityType = VOLUNTEER`, and `entityId = volunteer.id` in the same transaction as the volunteer application, with `newValues` containing the volunteer record. |
| FR-VOL-003 | The system shall reject a volunteer application when the `email` already belongs to another volunteer, returning `409` with the message `A volunteer with this email already exists`. |
| FR-VOL-004 | The system shall allow a public user to cancel a pending volunteer application via `PATCH /api/volunteers/{volunteerId}/cancel`, setting `status = CANCELLED`, and shall write an audit row with `action = CANCEL`, `entityType = VOLUNTEER`, and `entityId = volunteer.id`. |
| FR-VOL-005 | The system shall reject a volunteer cancellation when the payload's `email` does not match the volunteer's stored `email`, returning `403` with the message `Forbidden`. |
| FR-VOL-006 | The system shall reject a volunteer cancellation when the volunteer's `status != PENDING`, returning `400` with the message `Only pending volunteer applications can be cancelled`. |
| FR-VOL-007 | The system shall validate the volunteer cancel payload (`email` required, valid email address) and reject any invalid field. |
| FR-VOL-008 | The system shall allow `ADMIN` and `HR` to review a pending volunteer application via `PATCH /api/volunteers/{volunteerId}/review`, setting `status` to `APPROVED` or `REJECTED`, `reviewedById` to the acting user's id, `reviewedAt` to the current timestamp, and `rejectionReason` to the supplied value when `status = REJECTED`. |
| FR-VOL-009 | The system shall write an audit row with `action = APPROVE` (when `status = APPROVED`) or `action = REJECT` (when `status = REJECTED`), `entityType = VOLUNTEER`, and `entityId = volunteer.id`, with `oldValues` containing the previous volunteer record and `newValues` containing the updated volunteer record. |
| FR-VOL-010 | The system shall reject a volunteer review when the volunteer's `status != PENDING`, returning `400` with the message `Only pending volunteers can be reviewed`. |
| FR-VOL-011 | The system shall reject a volunteer review when the payload's `status` is not `APPROVED` or `REJECTED`, returning `400` with a validation error on the `status` field. |
| FR-VOL-012 | The system shall allow `ADMIN`, `HR`, and `PROJECT_MANAGER` to assign an approved volunteer to an active project via `POST /api/volunteers/{volunteerId}/assign` and shall return `201` with the created volunteer assignment whose `assignedById` is the acting user's id. |
| FR-VOL-013 | The system shall write an audit row with `action = ASSIGN`, `entityType = VOLUNTEER_ASSIGNMENT`, `entityId = assignment.id`, `projectId = project.id`, and `newValues` containing the assignment record, in the same transaction as the assignment creation. |
| FR-VOL-014 | The system shall reject a volunteer assignment when the `{volunteerId}` does not correspond to any volunteer, returning `404` with the message `Volunteer not found`. |
| FR-VOL-015 | The system shall reject a volunteer assignment when the volunteer's `status != APPROVED`, returning `400` with the message `Only approved volunteers can be assigned`. |
| FR-VOL-016 | The system shall reject a volunteer assignment when the project's `status != ACTIVE`, returning `400` with the message `Volunteers can only be assigned to active projects`. |
| FR-VOL-017 | The system shall reject a volunteer assignment when the caller is a `PROJECT_MANAGER` whose `id` does not match the project's `projectManagerId`, returning `403` with the message `Forbidden`. |
| FR-VOL-018 | The system shall reject a volunteer assignment when the volunteer is already assigned to the project, returning `409` with the message `Volunteer is already assigned to this project`. |
| FR-VOL-019 | The system shall allow `ADMIN` and `FINANCE_MANAGER` to pay a volunteer stipend via `POST /api/volunteers/{volunteerId}/pay-stipend`, delegating to the project-expense creation flow with `category = VOLUNTEERS`, `amount = data.amount`, `projectFundId`, `volunteerId`, and a `description` that includes the volunteer's full name and the optional notes. |
| FR-VOL-020 | The system shall set the stipend's project expense `description` to `Volunteer stipend: <volunteer.fullName>` with ` - <notes>` appended when `notes` is supplied. |
| FR-VOL-021 | The system shall, in the same transaction as the stipend payment, reduce the project fund's `allocatedBalance` and the project fund's financial account's `balance` by the stipend amount, create a `PROJECT_EXPENSE` financial transaction linked to the expense and the fund, touch the project fund's `updated_at`, and write an audit row with `action = EXPENSE`, `entityType = VOLUNTEER`, `entityId = volunteer.id`, `projectId = projectFund.projectId`, and `newValues` containing the created expense. |
| FR-VOL-022 | The system shall reject a stipend payment when the volunteer is not assigned to the project fund's project, returning `400` with the message `Volunteer is not assigned to this project`. |
| FR-VOL-023 | The system shall reject a stipend payment when the volunteer's `status != APPROVED`, returning `400` with the message `Only approved volunteers can receive stipends`. |
| FR-VOL-024 | The system shall reject a stipend payment when the project fund's `allocatedBalance` is less than the stipend amount, returning `400` with the message `Project fund has insufficient allocated funds (<currency>)`. |
| FR-VOL-025 | The system shall reject a stipend payment when the financial account's `balance` is less than the stipend amount, returning `400` with the message `Financial account has insufficient funds (<currency>)`, and when the financial account's `isActive = false`, returning `400` with the message `Financial account is inactive`. |
| FR-VOL-026 | The system shall reject a stipend payment when the project's `status != ACTIVE`, returning `400` with the message `Only active projects can pay volunteer stipends`. |
| FR-VOL-027 | The system shall reject a stipend payment when the project fund does not exist, returning `404` with the message `Project fund not found`. |
| FR-VOL-028 | The system shall list volunteers to `ADMIN`, `HR`, and `PROJECT_MANAGER` with pagination (`page` default 1, `limit` default 20, maximum 100), `status`, and `projectId` filters. |
| FR-VOL-029 | The system shall restrict volunteer listing for a `PROJECT_MANAGER` to volunteers assigned to projects whose `project_manager_id` matches the caller's `id`. |
| FR-VOL-030 | The system shall return a single volunteer to `ADMIN` and `HR`, and to `PROJECT_MANAGER` when the volunteer is assigned to at least one project whose `project_manager_id` matches the caller's `id`, returning `404` with the message `Volunteer not found` when the volunteer does not exist or is outside the caller's scope. |

---

## 3.12.5 Known gaps and notes

- **Volunteer is not a login-capable principal:** the `PrincipalType` enum includes `VOLUNTEER`, and the `apply` handler writes an audit row with `principalType: "VOLUNTEER"` and `userId: volunteer.id`. However, there is no volunteer authentication flow in the API specification: no login, refresh, logout, me, or change-password endpoint. The volunteer's `id` is used as the `userId` in the audit row, but no volunteer can authenticate as that id. This matches the gap G-01 recorded in `docs/authorization.md`. The story set does not include any volunteer authentication stories; if volunteer authentication is added, new stories would be needed. The `cancel` endpoint uses the `email` in the payload as a shared secret to identify the volunteer; this is the only "self-service" path a volunteer has today.
- **`apply` audit row uses `userId: volunteer.id`:** the audit row's `userId` is set to the newly created volunteer's `id`, and its `principalType` is `"VOLUNTEER"`. The `audit_logs` table's `user_id` column holds the volunteer id, not a staff user id. This is a deliberate use of the audit table's `principalType` discriminator. Queries against `audit_logs` that assume `user_id` is a staff user id will be confused by volunteer rows; consumers of `audit_logs` should check `principal_type` before interpreting `user_id`.
- **`cancel` audit row uses `principalType: "VOLUNTEER"` and `userId: volunteerId`:** the `cancel` handler writes an audit row with `userId: volunteerId` and `principalType: "VOLUNTEER"`. The `cancel` payload's `email` is used to authorise the cancellation; the handler compares the payload's `email` to the volunteer's stored `email` and throws `403` if they do not match. This is the current self-service authorisation mechanism for volunteers.
- **`review` accepts `status = APPROVED` or `status = REJECTED`:** the `reviewVolunteerSchema` restricts `status` to `APPROVED` or `REJECTED`. The `review` handler's `reviewPending` repository method is expected to update the volunteer row only when the row is currently `PENDING` (via a `where: { id, status: PENDING }`), and the handler checks `result.count !== 1` to throw `400` when the row is no longer pending. This protects against concurrent reviews. The audit action is chosen from `data.status`: `APPROVE` for `APPROVED`, `REJECT` for `REJECTED`.
- **`review` does not clear `rejectionReason` when approving:** the `review` handler passes `rejectionReason` only when `data.rejectionReason !== undefined`. If a volunteer is approved with no `rejectionReason`, the handler does not pass `rejectionReason` to the repository, so the column is not set to `null`. A volunteer that was previously rejected and is then reviewed again (which is not possible because the review handler only accepts `PENDING` rows) would keep the previous `rejectionReason`. Since only `PENDING` rows can be reviewed, a volunteer cannot be approved after being rejected; the `rejectionReason` column is effectively write-once at review time. If a re-review flow is added later, the handler should clear `rejectionReason` on approval.
- **`review` repository `count` check:** the `reviewPending` repository method returns `{ count }` from a Prisma `updateMany`. The handler throws `400` with `Volunteer is no longer pending review` if `count !== 1`. This guards against a race where a concurrent review or cancellation changes the row between the handler's initial read and the update. The audit row is written only after the update succeeds. US-VOL-003 AC3 and S-VOL-004 capture the resulting rejection; the concurrent race is covered by the same message.
- **`assign` repository `findAssignment` check:** the `assign` handler checks `volunteerRepository.findAssignment(volunteerId, projectId, tx)` before creating the assignment and throws `409` with `Volunteer is already assigned to this project` when the pair already exists. The `volunteer_assignments` table has a unique constraint `(volunteerId, projectId)` that provides a second line of defence for concurrent assignments. The handler's outer `try/catch` catches `Prisma.PrismaClientKnownRequestError` with code `P2002` and rethrows it as the same `409` message. US-VOL-004 AC8 and S-VOL-010 capture the result; the concurrent path is covered by the same message.
- **`assign` project manager scope:** the `assign` handler checks `actor.role === UserRole.PROJECT_MANAGER && project.projectManagerId !== userId` and throws `403`. The route-level `authorize` middleware restricts the endpoint to `ADMIN`, `HR`, and `PROJECT_MANAGER`, so a `PROJECT_MANAGER` reaches the service and the check runs. US-VOL-004 AC7 and S-VOL-009 capture this.
- **`payStipend` delegates to `projectExpenseService.create`:** the `payStipend` handler calls `projectExpenseService.create({ projectFundId, category: VOLUNTEERS, amount, description, volunteerId }, actor, tx)`. The `projectExpenseService.create` function is the same one used by `POST /api/project-expenses`, but it accepts a `volunteerId` field and a `transaction` parameter. The delegation means the stipend payment inherits the project expense flow's locking (financial account, project, and project fund row locks), balance validation, financial transaction creation, and audit row (the project expense audit row). The `payStipend` handler additionally writes its own audit row with `action = EXPENSE`, `entityType = VOLUNTEER`, and `entityId = volunteer.id`. So a stipend payment produces two audit rows: one with `entityType = PROJECT_EXPENSE` (written by the project expense service) and one with `entityType = VOLUNTEER` (written by `payStipend`). US-VOL-005 AC2 captures the `VOLUNTEER` audit row; the `PROJECT_EXPENSE` audit row is written by the project expense service and is covered in `07-project.md` US-PRJ-022.
- **`payStipend` does not check the caller's project manager scope:** the `payStipend` route is restricted to `ADMIN` and `FINANCE_MANAGER` by the route-level `authorize` middleware, so a `PROJECT_MANAGER` cannot reach the handler. The handler itself does not perform a `PROJECT_MANAGER` scope check. This is consistent with the route-level restriction. US-VOL-005 AC14 captures the `403` for other roles.
- **`payStipend` does not pass a `transaction` option to `projectExpenseService.create`:** the handler calls `projectExpenseService.create(payload, actor, tx)` passing its own transaction client, so the project expense creation runs inside the stipend handler's transaction. The `payStipend` handler's transaction wraps both the volunteer read, the project fund read, the assignment read, the project expense creation, and the `VOLUNTEER` audit row. This means a failure in the `VOLUNTEER` audit row rolls back the entire stipend payment. US-VOL-005 AC2 captures this.
- **`payStipend` description format:** the handler builds `description = \`Volunteer stipend: ${volunteer.fullName}${data.notes ? \` - ${data.notes}\` : ""}\``. When `notes` is omitted or empty, the description is `Volunteer stipend: <fullName>`. When `notes` is supplied, the description is `Volunteer stipend: <fullName> - <notes>`. US-VOL-005 AC1 and FR-VOL-020 capture this.
- **`payStipend` does not check `volunteer.fullName` length:** the `volunteer.fullName` is concatenated into the `description` which the project expense schema limits to 5000 characters. A volunteer with a `fullName` of up to 150 characters (the schema limit) plus notes of up to 5000 characters could exceed 5000 characters in the description. The project expense `description` is `z.string().max(5000)`, so a payload that pushes the description past 5000 characters will be rejected with a validation error on `description` inside the delegated `projectExpenseService.create` call. The story does not add a specific acceptance criterion for this case; the validation error is surfaced as a `400` from the schema. If the description length should be capped, the handler could truncate the notes; the current implementation delegates the schema check.
- **`list` uses `projectManagerScope`:** the `list` handler calls `projectManagerScope(actor)` which calls `requireStaffRole(actor)` and returns `parseId(actor.sub)` when the caller is a `PROJECT_MANAGER`, or `undefined` otherwise. `requireStaffRole` throws `403` when the caller is not `ADMIN`, `HR`, or `PROJECT_MANAGER`. The route-level `authorize` middleware restricts the endpoint to the same three roles, so the `requireStaffRole` check is a second line of defence. The `PROJECT_MANAGER` scope adds `projectManagerId: parseId(actor.sub)` to the filters. US-VOL-006 AC8 and S-VOL-013 capture this.
- **`getById` uses `findManyWithScope`:** the `getById` handler calls `volunteerRepository.findManyWithScope(parseId(idValue), managerId)` where `managerId` is `undefined` for `ADMIN` and `HR`, and `parseId(actor.sub)` for `PROJECT_MANAGER`. The repository is expected to return the volunteer when it exists (and, when `managerId` is defined, when the volunteer has at least one assignment to a project whose `projectManagerId` matches `managerId`). A `PROJECT_MANAGER` reading a volunteer outside their scope receives `null` and the handler throws `404` with `Volunteer not found`. US-VOL-007 AC2 and AC3 and S-VOL-014 capture this.
- **`getById` `findManyWithScope` name:** the repository method is named `findManyWithScope` even though it returns a single volunteer (called with a single id). This is a naming inconsistency in the repository; the handler treats it as a single-record lookup. The story set records the behaviour; the method name should be `findByIdWithScope` if it is refactored.
- **`payStipend` uses `projectFundRepository.findForPosting`:** the handler reads the project fund with `findForPosting` which is the same helper used by the project expense flow. The helper is expected to return the fund with its project included (so `projectFund.project.status` can be checked). US-VOL-005 AC6 captures the project status check. If the helper does not include the project, the `projectFund.project.status` access would fail; the helper is part of the project-fund read contract used across the codebase.
- **`apply` catches `P2002`:** the `apply` handler's outer `try/catch` catches `Prisma.PrismaClientKnownRequestError` with code `P2002` and rethrows it as `409` with `A volunteer with this email already exists`. This is a belt-and-braces check in addition to the `findByEmail` pre-check. A concurrent request that passes the pre-check but fails the unique constraint on insert is still returned as `409`. US-VOL-001 AC3 captures the result; the concurrent path is covered by the same message.
- **No `DELETE` endpoint for volunteers or assignments:** the API specification lists no delete endpoint for volunteers or volunteer assignments. A volunteer application can be cancelled while `PENDING`, but an `APPROVED` volunteer cannot be un-approved or deleted, and an assignment cannot be removed. This is captured by the absence of any delete or update FRs for the volunteer record and the assignment record. If un-assignment or volunteer archival is needed, new endpoints and stories would be required.
- **`volunteers` table has no `mustChangePassword` or `refreshToken`:** the `volunteers` table (see `docs/database/schema.md`) has `fullName`, `email`, `phone`, `skills`, `status`, `createdAt`, `reviewedById`, `reviewedAt`, `rejectionReason`. There is no password, no refresh token, and no `mustChangePassword` column. This is consistent with the volunteer not being a login-capable principal. The `cancel` endpoint's `email` check is the only self-service authorisation the volunteer has.
- **`volunteers.phone` is required but not validated as a Palestinian mobile number:** the `applyVolunteerSchema` uses `z.string().min(5).max(30)` for `phone`, not the `phoneSchema` from `common.schema.ts` (which validates the Palestinian mobile format). A volunteer can apply with a phone that does not match the Palestinian mobile format, while a staff user, family, or donor with the same phone would be rejected. This is a validation inconsistency across the codebase. US-VOL-001 AC6 captures the length check; the format check is not enforced by the schema. If format validation is desired, the schema should use `phoneSchema`; the story would then add an acceptance criterion for the format.
- **`volunteers.email` is unique but not lowercased:** the `applyVolunteerSchema` uses `z.email(...)` which validates the format but does not lowercase the email. The `users` and `donors` schemas use `z.email(...).trim().toLowerCase()` to normalize the email before lookup. A volunteer can apply with `Volunteer@Example.com` and a second application with `volunteer@example.com` would pass the unique constraint check (because the stored values differ) and create a duplicate volunteer for the same logical email. This is a consistency gap across the codebase. US-VOL-001 AC4 does not add an acceptance criterion for email normalization because the schema does not normalize; if normalization is desired, the schema should be updated and the story would add an acceptance criterion.

---

## Change log

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-14 | — | Initial volunteers module functional requirements. Seven stories, fourteen scenarios, thirty FRs covering public volunteer application and cancellation with email-based self-service authorisation, `ADMIN`/`HR` review with approve/reject audit actions, `ADMIN`/`HR`/`PROJECT_MANAGER` assignment with project-manager scoping and duplicate detection, `ADMIN`/`FINANCE_MANAGER` stipend payment delegated to the project expense flow with `VOLUNTEERS` category, and volunteer listing and detail with `PROJECT_MANAGER` project-manager scoping. |