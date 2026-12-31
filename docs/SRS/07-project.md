# Project - Functional Requirements

**Module:** `src/modules/project/`  
**Submodules:** `projects`, `monetary-aids`, `parcel-aids`, `project-funds`, `expenses`  
**Endpoints covered:** 23 (see `docs/API-specification.md`)  
**Authorization reference:** `docs/authorization.md` §4.7  
**Stories:** 22 · **Scenarios:** 15 · **FRs:** 64

---

## 3.7.1 User Stories (with acceptance criteria)

### Projects (`/api/projects`)

#### US-PRJ-001: Public user lists projects

**As a** public client
**I want** to list projects with search, status, and pagination
**So that** I can browse the project directory

**Acceptance criteria**

- AC1: Given no authentication, when the client submits `GET /api/projects` with no query parameters, then the response is `200` with `data` containing up to 20 projects and `meta` containing `{ page: 1, limit: 20, total, totalPages }`.
- AC2: Given the `search` query parameter, when the client submits `GET /api/projects?search=ramadan`, then `data` contains only projects whose searchable fields match `ramadan` and `meta.total` reflects the filtered count.
- AC3: Given the `status` query parameter, when the client submits `GET /api/projects?status=ACTIVE`, then `data` contains only projects whose `status = ACTIVE` and `meta.total` reflects the filtered count.
- AC4: Given a `status` that is not one of the `ProjectStatus` enum values (`DRAFT`, `ACTIVE`, `COMPLETED`, `CANCELLED`), when the request is validated, then the response is `400` with a validation error on the `status` field.
- AC5: Given a `page` and `limit` in the query, when the client submits `GET /api/projects?page=2&limit=10`, then `data` contains the second page of up to 10 projects and `meta.page` is `2`.
- AC6: Given a `limit` greater than 100, when the request is validated, then the response is `400` with a validation error on the `limit` field.

**Traceability:** FR-PRJ-001, FR-PRJ-002  
**Endpoints:** `GET /api/projects`  
**Tests:** `tests/modules/project/projects/list.test.ts`

---

#### US-PRJ-002: Public user reads a single project

**As a** public client
**I want** to read a single project
**So that** I can view its details

**Acceptance criteria**

- AC1: Given no authentication and an existing project id, when the client submits `GET /api/projects/{projectId}`, then the response is `200` with the project record.
- AC2: Given a `{projectId}` that does not correspond to any project, when the request is processed, then the response is `404` with the message `Project not found`.
- AC3: Given a `{projectId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `id` parameter.

**Traceability:** FR-PRJ-003  
**Endpoints:** `GET /api/projects/{projectId}`  
**Tests:** `tests/modules/project/projects/get.test.ts`

---

#### US-PRJ-003: Admin or branch manager creates a project

**As an** `ADMIN` or `BRANCH_MANAGER` user
**I want** to create a project
**So that** aid can be allocated to it

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `BRANCH_MANAGER` user and a valid payload (`name`, optional `description`, `startDate`, optional `endDate`, optional `projectManagerId`), when the user submits `POST /api/projects`, then the response is `201` with the created project whose `status = DRAFT`.
- AC2: Given a successful creation, when the response is returned, then `created_by_id` is set to the acting user's id, and an audit row with `action = CREATE` and `entityType = PROJECT` is written in the same transaction with `projectId` set to the new project's id.
- AC3: Given a `name` that already exists on another project, when the request is processed, then the response is `409` with the message `A project with this name already exists` and no project is created.
- AC4: Given a `projectManagerId` that does not correspond to any user, when the request is processed, then the response is `404` with the message `Assigned project manager not found`.
- AC5: Given a `projectManagerId` whose user role is not `PROJECT_MANAGER`, when the request is processed, then the response is `400` with the message `Assigned user is not a project manager`.
- AC6: Given a `projectManagerId` whose user has `isActive = false`, when the request is processed, then the response is `400` with the message `Assigned project manager is inactive`.
- AC7: Given a payload that fails validation (`name` shorter than 1 or longer than 200 characters, `description` longer than 5000 characters, invalid `startDate` or `endDate`, `projectManagerId` not a positive integer string), when the request is validated, then the response is `400` with a validation error on the offending field.
- AC8: Given a non-`ADMIN`, non-`BRANCH_MANAGER` authenticated staff user, when the user submits `POST /api/projects`, then the response is `403`.
- AC9: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-PRJ-004, FR-PRJ-005, FR-PRJ-006, FR-PRJ-007, FR-PRJ-008  
**Endpoints:** `POST /api/projects`  
**Tests:** `tests/modules/project/projects/create.test.ts`

##### Scenario S-PRJ-001: Creating a project with a duplicate name is refused

**Given** an authenticated `ADMIN` user
**And** a project already exists with `name = "Ramadan Relief 2026"`
**When** the user submits `POST /api/projects` with `name = "Ramadan Relief 2026"` and an otherwise valid payload
**Then** the response is `409` with the message `A project with this name already exists`
**And** no project is created
**And** no audit row is written

**Traceability:** FR-PRJ-006  
**Tests:** `tests/modules/project/projects/create-duplicate-name.test.ts`

##### Scenario S-PRJ-002: Assigning a non-project-manager user is refused

**Given** an authenticated `ADMIN` user
**And** a user whose role is `FIELD_RESEARCHER`
**When** the user submits `POST /api/projects` with `projectManagerId` set to that user
**Then** the response is `400` with the message `Assigned user is not a project manager`
**And** no project is created
**And** no audit row is written

**Traceability:** FR-PRJ-007  
**Tests:** `tests/modules/project/projects/create-invalid-manager-role.test.ts`

##### Scenario S-PRJ-003: Assigning an inactive project manager is refused

**Given** an authenticated `ADMIN` user
**And** a user whose role is `PROJECT_MANAGER` and `isActive = false`
**When** the user submits `POST /api/projects` with `projectManagerId` set to that user
**Then** the response is `400` with the message `Assigned project manager is inactive`
**And** no project is created
**And** no audit row is written

**Traceability:** FR-PRJ-008  
**Tests:** `tests/modules/project/projects/create-inactive-manager.test.ts`

---

#### US-PRJ-004: Admin or branch manager updates a project

**As an** `ADMIN` or `BRANCH_MANAGER` user
**I want** to update a project's name, description, dates, status, or project manager
**So that** the project reflects current plans

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `BRANCH_MANAGER` user and an existing project id, when the user submits `PATCH /api/projects/{projectId}` with at least one field (`name`, `description`, `startDate`, `endDate`, `status`, `projectManagerId`), then the response is `200` with the updated project.
- AC2: Given a successful update, when the response is returned, then an audit row with `action = UPDATE` and `entityType = PROJECT` is written in the same transaction, with `oldValues` containing the previous project record and `newValues` containing the updated project record.
- AC3: Given a `name` that already exists on another project, when the request is processed, then the response is `409` with the message `A project with this name already exists` and no update is persisted.
- AC4: Given a `projectManagerId` that does not correspond to any user, when the request is processed, then the response is `404` with the message `Assigned project manager not found`.
- AC5: Given a `projectManagerId` whose user role is not `PROJECT_MANAGER`, when the request is processed, then the response is `400` with the message `Assigned user is not a project manager`.
- AC6: Given a `projectManagerId` whose user has `isActive = false`, when the request is processed, then the response is `400` with the message `Assigned project manager is inactive`.
- AC7: Given a `projectManagerId` of `null`, when the request is validated, then the update clears the project's `project_manager_id`.
- AC8: Given a `status` that is not one of the `ProjectStatus` enum values (`DRAFT`, `ACTIVE`, `COMPLETED`, `CANCELLED`), when the request is validated, then the response is `400` with a validation error on the `status` field.
- AC9: Given a payload that fails validation on any field, when the request is validated, then the response is `400` with a validation error on the offending field.
- AC10: Given a `{projectId}` that does not correspond to any project, when the request is processed, then the response is `404` with the message `Project not found`.
- AC11: Given a `{projectId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `id` parameter.
- AC12: Given a non-`ADMIN`, non-`BRANCH_MANAGER` authenticated staff user, when the user submits `PATCH /api/projects/{projectId}`, then the response is `403`.
- AC13: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-PRJ-009, FR-PRJ-010, FR-PRJ-011  
**Endpoints:** `PATCH /api/projects/{projectId}`  
**Tests:** `tests/modules/project/projects/update.test.ts`

---

#### US-PRJ-005: Admin cancels a project

**As an** `ADMIN` user
**I want** to cancel a project
**So that** it is marked as no longer active without being deleted

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and an existing project id, when the user submits `PATCH /api/projects/{projectId}/cancel`, then the response is `200` with the updated project whose `status = CANCELLED`.
- AC2: Given a successful cancellation, when the response is returned, then an audit row with `action = CANCEL` and `entityType = PROJECT` is written in the same transaction, with `oldValues` containing `{ status: <previous> }` and `newValues` containing `{ status: "CANCELLED" }`.
- AC3: Given a `{projectId}` that does not correspond to any project, when the request is processed, then the response is `404` with the message `Project not found`.
- AC4: Given a `{projectId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `id` parameter.
- AC5: Given a non-`ADMIN` authenticated staff user, when the user submits `PATCH /api/projects/{projectId}/cancel`, then the response is `403`.
- AC6: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-PRJ-012, FR-PRJ-013  
**Endpoints:** `PATCH /api/projects/{projectId}/cancel`  
**Tests:** `tests/modules/project/projects/cancel.test.ts`

---

### Project parcel aids (`/api/projects/{projectId}/parcel-aids`)

#### US-PRJ-006: Staff user lists project parcel aids

**As an** `ADMIN`, `BRANCH_MANAGER`, `DISTRIBUTOR`, `INVENTORY_MANAGER`, or `PROJECT_MANAGER` user
**I want** to list the parcel aids for a project
**So that** I can review the parcel targets and inventory stock

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and an existing project id, when the user submits `GET /api/projects/{projectId}/parcel-aids`, then the response is `200` with the project's parcel aids including their inventory stock information.
- AC2: Given an authenticated `INVENTORY_MANAGER`, `BRANCH_MANAGER`, `DISTRIBUTOR`, or `PROJECT_MANAGER` user, when the user submits `GET /api/projects/{projectId}/parcel-aids`, then the response is `200` with the same shape as the `ADMIN` response.
- AC3: Given an authenticated `PROJECT_MANAGER` whose `id` does not match the project's `projectManagerId`, when the user submits `GET /api/projects/{projectId}/parcel-aids`, then the response is `403` with the message `Forbidden`.
- AC4: Given an authenticated `BRANCH_MANAGER` whose `branchId` is `NULL`, when the user submits `GET /api/projects/{projectId}/parcel-aids`, then the response is `403` with the message `Forbidden`.
- AC5: Given an authenticated `BRANCH_MANAGER` whose `branchId` is `B1`, when the user submits `GET /api/projects/{projectId}/parcel-aids`, then the response's inventory stock information is restricted to inventories whose `branchId = B1`.
- AC6: Given a `{projectId}` that does not correspond to any project, when the request is processed, then the response is `404` with the message `Project not found`.
- AC7: Given a `{projectId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `projectId` parameter.
- AC8: Given a non-`ADMIN`, non-`BRANCH_MANAGER`, non-`DISTRIBUTOR`, non-`INVENTORY_MANAGER`, non-`PROJECT_MANAGER` authenticated staff user, when the user submits `GET /api/projects/{projectId}/parcel-aids`, then the response is `403`.
- AC9: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-PRJ-014, FR-PRJ-015, FR-PRJ-016  
**Endpoints:** `GET /api/projects/{projectId}/parcel-aids`, `GET /api/projects/{projectId}/project-parcels`  
**Tests:** `tests/modules/project/parcel-aids/list.test.ts`

##### Scenario S-PRJ-004: Branch manager lists project parcel aids and sees only their branch's inventory stock

**Given** an authenticated `BRANCH_MANAGER` whose `branchId` is `B1`
**And** a project `PR1` with parcel aids whose inventories include `I1` (branch `B1`) and `I2` (branch `B2`)
**When** the user submits `GET /api/projects/{PR1}/parcel-aids`
**Then** the response is `200`
**And** the inventory stock information in the response is restricted to inventories in branch `B1` (`I1`)
**And** `I2` does not appear in the inventory stock breakdown

**Traceability:** FR-PRJ-016  
**Tests:** `tests/modules/project/parcel-aids/list-branch-scoping.test.ts`

---

#### US-PRJ-007: Staff user reads a single project parcel aid

**As an** `ADMIN`, `BRANCH_MANAGER`, `DISTRIBUTOR`, `INVENTORY_MANAGER`, or `PROJECT_MANAGER` user
**I want** to read a single project parcel aid
**So that** I can view its target quantity and inventory stock

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and an existing project id and aid id, when the user submits `GET /api/projects/{projectId}/parcel-aids/{aidId}`, then the response is `200` with the parcel aid including its inventory stock information.
- AC2: Given an authenticated `PROJECT_MANAGER` whose `id` does not match the project's `projectManagerId`, when the user submits `GET /api/projects/{projectId}/parcel-aids/{aidId}`, then the response is `403` with the message `Forbidden`.
- AC3: Given an authenticated `BRANCH_MANAGER` whose `branchId` is `NULL`, when the user submits `GET /api/projects/{projectId}/parcel-aids/{aidId}`, then the response is `403` with the message `Forbidden`.
- AC4: Given an authenticated `BRANCH_MANAGER` whose `branchId` is `B1`, when the user submits `GET /api/projects/{projectId}/parcel-aids/{aidId}`, then the response's inventory stock information is restricted to inventories whose `branchId = B1`.
- AC5: Given a `{aidId}` that does not correspond to an aid of `{projectId}`, when the request is processed, then the response is `404` with the message `Project parcel aid not found`.
- AC6: Given a `{projectId}` or `{aidId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the offending parameter.
- AC7: Given a non-`ADMIN`, non-`BRANCH_MANAGER`, non-`DISTRIBUTOR`, non-`INVENTORY_MANAGER`, non-`PROJECT_MANAGER` authenticated staff user, when the user submits `GET /api/projects/{projectId}/parcel-aids/{aidId}`, then the response is `403`.
- AC8: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-PRJ-017, FR-PRJ-018  
**Endpoints:** `GET /api/projects/{projectId}/parcel-aids/{aidId}`  
**Tests:** `tests/modules/project/parcel-aids/get.test.ts`

---

#### US-PRJ-008: Admin or inventory manager creates a project parcel aid

**As an** `ADMIN` or `INVENTORY_MANAGER` user
**I want** to create a parcel aid target for a project
**So that** the project can allocate and distribute parcels

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `INVENTORY_MANAGER` user and a valid payload (`parcelTemplateId`, `targetQuantity` of at least 1), when the user submits `POST /api/projects/{projectId}/parcel-aids`, then the response is `201` with the created parcel aid whose `status = PENDING`.
- AC2: Given a successful creation, when the response is returned, then an audit row with `action = CREATE`, `entityType = PROJECT_PARCEL_AID`, and `projectId` set to the project's id is written in the same transaction.
- AC3: Given a `{projectId}` whose project `status` is not `ACTIVE`, when the request is processed, then the response is `400` with the message `Only active projects can have parcel aids created` and no aid is created.
- AC4: Given a `parcelTemplateId` that does not correspond to any parcel template, when the request is processed, then the response is `404` with the message `Parcel template not found`.
- AC5: Given a `(projectId, parcelTemplateId)` pair that already has an aid row, when the request is processed, then the response is `409` with the message `This parcel template already has an aid target for the project` and no aid is created.
- AC6: Given a `targetQuantity` that is not a positive integer, when the request is validated, then the response is `400` with a validation error on the `targetQuantity` field.
- AC7: Given a `parcelTemplateId` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `parcelTemplateId` field.
- AC8: Given a `{projectId}` that does not correspond to any project, when the request is processed, then the response is `404` with the message `Project not found`.
- AC9: Given a non-`ADMIN`, non-`INVENTORY_MANAGER` authenticated staff user, when the user submits `POST /api/projects/{projectId}/parcel-aids`, then the response is `403`.
- AC10: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-PRJ-019, FR-PRJ-020, FR-PRJ-021, FR-PRJ-022  
**Endpoints:** `POST /api/projects/{projectId}/parcel-aids`  
**Tests:** `tests/modules/project/parcel-aids/create.test.ts`

##### Scenario S-PRJ-005: Creating a parcel aid on a non-active project is refused

**Given** an authenticated `ADMIN` user
**And** a project `PR1` whose `status = DRAFT`
**When** the user submits `POST /api/projects/{PR1}/parcel-aids` with a valid payload
**Then** the response is `400` with the message `Only active projects can have parcel aids created`
**And** no parcel aid is created
**And** no audit row is written

**Traceability:** FR-PRJ-021  
**Tests:** `tests/modules/project/parcel-aids/create-non-active-project.test.ts`

##### Scenario S-PRJ-006: Creating a duplicate parcel aid for the same template is refused

**Given** an authenticated `ADMIN` user
**And** a project `PR1` that already has a parcel aid for parcel template `P1`
**When** the user submits `POST /api/projects/{PR1}/parcel-aids` with `parcelTemplateId = P1`
**Then** the response is `409` with the message `This parcel template already has an aid target for the project`
**And** no parcel aid is created
**And** no audit row is written

**Traceability:** FR-PRJ-022  
**Tests:** `tests/modules/project/parcel-aids/create-duplicate.test.ts`

---

#### US-PRJ-009: Admin or inventory manager updates a project parcel aid

**As an** `ADMIN` or `INVENTORY_MANAGER` user
**I want** to update a project parcel aid's template or target quantity
**So that** the aid reflects current project needs

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `INVENTORY_MANAGER` user and an existing project id and aid id, when the user submits `PATCH /api/projects/{projectId}/parcel-aids/{aidId}` with at least one field (`parcelTemplateId`, `targetQuantity`), then the response is `200` with the updated parcel aid.
- AC2: Given a successful update, when the response is returned, then an audit row with `action = UPDATE`, `entityType = PROJECT_PARCEL_AID`, and `projectId` set to the project's id is written in the same transaction, with `oldValues` containing `{ projectStatus, projectParcel }` and `newValues` containing `{ projectStatus, projectParcel }`.
- AC3: Given a parcel aid whose `status = CANCELLED`, when the user submits `PATCH /api/projects/{projectId}/parcel-aids/{aidId}`, then the response is `400` with the message `Cancelled parcel aid cannot be updated`.
- AC4: Given a `parcelTemplateId` that does not correspond to any parcel template (when the new template differs from the current one), when the request is processed, then the response is `404` with the message `Parcel template not found`.
- AC5: Given an empty payload (`{}`), when the request is validated, then the response is `400` with the message `At least one field must be provided`.
- AC6: Given a payload that fails validation on any field, when the request is validated, then the response is `400` with a validation error on the offending field.
- AC7: Given a `{projectId}` that does not correspond to any project, when the request is processed, then the response is `404` with the message `Project not found`.
- AC8: Given a `{aidId}` that does not correspond to an aid of `{projectId}`, when the request is processed, then the response is `404` with the message `Project parcel aid not found`.
- AC9: Given a non-`ADMIN`, non-`INVENTORY_MANAGER` authenticated staff user, when the user submits `PATCH /api/projects/{projectId}/parcel-aids/{aidId}`, then the response is `403`.
- AC10: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-PRJ-023, FR-PRJ-024, FR-PRJ-025  
**Endpoints:** `PATCH /api/projects/{projectId}/parcel-aids/{aidId}`  
**Tests:** `tests/modules/project/parcel-aids/update.test.ts`

---

#### US-PRJ-010 - Admin or inventory manager cancels a project parcel aid

**As an** `ADMIN` or `INVENTORY_MANAGER` user
**I want** to cancel a project parcel aid
**So that** the aid is marked as no longer active

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `INVENTORY_MANAGER` user and an existing project id and aid id, when the user submits `PATCH /api/projects/{projectId}/parcel-aids/{aidId}/cancel`, then the response is `200` with the updated parcel aid whose `status = CANCELLED`.
- AC2: Given a successful cancellation, when the response is returned, then an audit row with `action = CANCEL`, `entityType = PROJECT_PARCEL_AID`, and `projectId` set to the project's id is written in the same transaction, with `oldValues` containing `{ projectStatus, projectParcel }` and `newValues` containing `{ projectStatus, projectParcel }`.
- AC3: Given a `{projectId}` that does not correspond to any project, when the request is processed, then the response is `404` with the message `Project not found`.
- AC4: Given a `{aidId}` that does not correspond to an aid of `{projectId}`, when the request is processed, then the response is `404` with the message `Project parcel aid not found`.
- AC5: Given a non-`ADMIN`, non-`INVENTORY_MANAGER` authenticated staff user, when the user submits `PATCH /api/projects/{projectId}/parcel-aids/{aidId}/cancel`, then the response is `403`.
- AC6: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-PRJ-026, FR-PRJ-027  
**Endpoints:** `PATCH /api/projects/{projectId}/parcel-aids/{aidId}/cancel`  
**Tests:** `tests/modules/project/parcel-aids/cancel.test.ts`

---

#### US-PRJ-011 - Admin or inventory manager cancels a project parcel target

**As an** `ADMIN` or `INVENTORY_MANAGER` user
**I want** to cancel a project parcel target identified by template
**So that** the target is marked as cancelled using the project-parcels route

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `INVENTORY_MANAGER` user and an existing project id and parcel template id, when the user submits `PATCH /api/projects/{projectId}/parcels/{parcelTemplateId}/cancel`, then the response is `200` with the updated parcel target whose `status = CANCELLED`.
- AC2: Given a successful cancellation, when the response is returned, then an audit row with `action = CANCEL`, `entityType = PROJECT_PARCEL_AID`, and `projectId` set to the project's id is written in the same transaction, with `oldValues` containing `{ status: <previous> }` and `newValues` containing `{ status: "CANCELLED" }`.
- AC3: Given a `(projectId, parcelTemplateId)` pair that does not correspond to any parcel target, when the request is processed, then the response is `404` with the message `Project parcel not found`.
- AC4: Given a `{projectId}` or `{parcelTemplateId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the offending parameter.
- AC5: Given a non-`ADMIN`, non-`INVENTORY_MANAGER` authenticated staff user, when the user submits `PATCH /api/projects/{projectId}/parcels/{parcelTemplateId}/cancel`, then the response is `403`.
- AC6: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-PRJ-028  
**Endpoints:** `PATCH /api/projects/{projectId}/parcels/{parcelTemplateId}/cancel`  
**Tests:** `tests/modules/project/parcel-aids/cancel-parcel.test.ts`

---

#### US-PRJ-012: Staff user reads a single project parcel target by template

**As an** `ADMIN`, `BRANCH_MANAGER`, `DISTRIBUTOR`, `INVENTORY_MANAGER`, or `PROJECT_MANAGER` user
**I want** to read a project parcel target by template
**So that** I can view its status and inventory stock

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and an existing project id and parcel template id, when the user submits `GET /api/projects/{projectId}/parcels/{parcelTemplateId}`, then the response is `200` with the project parcel target including its inventory stock information.
- AC2: Given an authenticated `PROJECT_MANAGER` whose `id` does not match the project's `projectManagerId`, when the user submits `GET /api/projects/{projectId}/parcels/{parcelTemplateId}`, then the response is `403` with the message `Forbidden`.
- AC3: Given an authenticated `BRANCH_MANAGER` whose `branchId` is `NULL`, when the user submits `GET /api/projects/{projectId}/parcels/{parcelTemplateId}`, then the response is `403` with the message `Forbidden`.
- AC4: Given an authenticated `BRANCH_MANAGER` whose `branchId` is `B1`, when the user submits `GET /api/projects/{projectId}/parcels/{parcelTemplateId}`, then the response's inventory stock information is restricted to inventories whose `branchId = B1`.
- AC5: Given a `(projectId, parcelTemplateId)` pair that does not correspond to any project parcel, when the request is processed, then the response is `404` with the message `Project parcel not found`.
- AC6: Given a non-`ADMIN`, non-`BRANCH_MANAGER`, non-`DISTRIBUTOR`, non-`INVENTORY_MANAGER`, non-`PROJECT_MANAGER` authenticated staff user, when the user submits `GET /api/projects/{projectId}/parcels/{parcelTemplateId}`, then the response is `403`.
- AC7: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-PRJ-029  
**Endpoints:** `GET /api/projects/{projectId}/parcels/{parcelTemplateId}`  
**Tests:** `tests/modules/project/parcel-aids/get-parcel.test.ts`

---

### Project monetary aids (`/api/projects/{projectId}/monetary-aids`)

#### US-PRJ-013: Admin or finance manager creates a project monetary aid

**As an** `ADMIN` or `FINANCE_MANAGER` user
**I want** to create a monetary aid target for a project
**So that** the project can distribute monetary assistance

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `FINANCE_MANAGER` user and a valid payload (`projectFundId` optional or `null`, `targetQuantity` positive integer default 1, `amount` positive number, `currency` in `{"ILS", "USD", "JOD"}` or `null`, optional `description` up to 255 characters), when the user submits `POST /api/projects/{projectId}/monetary-aids`, then the response is `201` with the created monetary aid whose `status = ACTIVE`.
- AC2: Given a successful creation, when the response is returned, then an audit row with `action = CREATE`, `entityType = PROJECT_MONETARY_AID`, and `projectId` set to the project's id is written in the same transaction.
- AC3: Given a `{projectId}` whose project `status` is not `ACTIVE`, when the request is processed, then the response is `400` with the message `Only active projects can have monetary aid created` and no aid is created.
- AC4: Given a `projectFundId` that does not correspond to any project fund of the project, when the request is processed, then the response is `404` with the message `Project fund not found` and no aid is created.
- AC5: Given a `projectFundId` of `null`, when the request is processed, then the aid is created with `projectFundId = null`.
- AC6: Given a payload that fails validation (`targetQuantity` not a positive integer, `amount` zero or negative, `currency` not in the allowed set, `description` shorter than 1 or longer than 255 characters, `projectFundId` not a positive integer string), when the request is validated, then the response is `400` with a validation error on the offending field.
- AC7: Given a `{projectId}` that does not correspond to any project, when the request is processed, then the response is `404` with the message `Project not found`.
- AC8: Given a non-`ADMIN`, non-`FINANCE_MANAGER` authenticated staff user, when the user submits `POST /api/projects/{projectId}/monetary-aids`, then the response is `403`.
- AC9: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-PRJ-030, FR-PRJ-031, FR-PRJ-032, FR-PRJ-033  
**Endpoints:** `POST /api/projects/{projectId}/monetary-aids`  
**Tests:** `tests/modules/project/monetary-aids/create.test.ts`

##### Scenario S-PRJ-007: Creating a monetary aid on a non-active project is refused

**Given** an authenticated `ADMIN` user
**And** a project `PR1` whose `status = COMPLETED`
**When** the user submits `POST /api/projects/{PR1}/monetary-aids` with a valid payload
**Then** the response is `400` with the message `Only active projects can have monetary aid created`
**And** no aid is created
**And** no audit row is written

**Traceability:** FR-PRJ-032  
**Tests:** `tests/modules/project/monetary-aids/create-non-active-project.test.ts`

##### Scenario S-PRJ-008: Creating a monetary aid with a fund from another project is refused

**Given** an authenticated `ADMIN` user
**And** a project `PR1`
**And** a project fund `F2` that belongs to a different project `PR2`
**When** the user submits `POST /api/projects/{PR1}/monetary-aids` with `projectFundId = F2`
**Then** the response is `404` with the message `Project fund not found`
**And** no aid is created
**And** no audit row is written

**Traceability:** FR-PRJ-033  
**Tests:** `tests/modules/project/monetary-aids/create-fund-wrong-project.test.ts`

---

#### US-PRJ-014: Staff user lists project monetary aids

**As an** `ADMIN`, `FINANCE_MANAGER`, `BRANCH_MANAGER`, `DISTRIBUTOR`, or `PROJECT_MANAGER` user
**I want** to list the monetary aids for a project with their fund and account balances
**So that** I can review the aid targets and available funds

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and an existing project id, when the user submits `GET /api/projects/{projectId}/monetary-aids`, then the response is `200` with the project's monetary aids.
- AC2: Given a monetary aid that has a `projectFundId`, when the response is returned, then the aid includes `projectFund.balance`, `projectFund.totalReceived`, `projectFund.totalSpent`, and `projectFund.financialAccount.balance`.
- AC3: Given a monetary aid whose `projectFundId = null`, when the response is returned, then the aid is returned without a `projectFund` object.
- AC4: Given an authenticated `PROJECT_MANAGER` whose `id` does not match the project's `projectManagerId`, when the user submits `GET /api/projects/{projectId}/monetary-aids`, then the response is `403` with the message `Forbidden`.
- AC5: Given a `{projectId}` that does not correspond to any project, when the request is processed, then the response is `404` with the message `Project not found`.
- AC6: Given a non-`ADMIN`, non-`FINANCE_MANAGER`, non-`BRANCH_MANAGER`, non-`DISTRIBUTOR`, non-`PROJECT_MANAGER` authenticated staff user, when the user submits `GET /api/projects/{projectId}/monetary-aids`, then the response is `403`.
- AC7: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-PRJ-034, FR-PRJ-035  
**Endpoints:** `GET /api/projects/{projectId}/monetary-aids`  
**Tests:** `tests/modules/project/monetary-aids/list.test.ts`

---

#### US-PRJ-015: Staff user reads a single project monetary aid

**As an** `ADMIN`, `FINANCE_MANAGER`, `BRANCH_MANAGER`, `DISTRIBUTOR`, or `PROJECT_MANAGER` user
**I want** to read a single project monetary aid
**So that** I can view its target and fund details

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and an existing project id and aid id, when the user submits `GET /api/projects/{projectId}/monetary-aids/{aidId}`, then the response is `200` with the monetary aid.
- AC2: Given an authenticated `PROJECT_MANAGER` whose `id` does not match the project's `projectManagerId`, when the user submits `GET /api/projects/{projectId}/monetary-aids/{aidId}`, then the response is `403` with the message `Forbidden`.
- AC3: Given a `{aidId}` that does not correspond to an aid of `{projectId}`, when the request is processed, then the response is `404` with the message `Project monetary aid not found`.
- AC4: Given a `{projectId}` that does not correspond to any project, when the request is processed, then the response is `404` with the message `Project not found`.
- AC5: Given a non-`ADMIN`, non-`FINANCE_MANAGER`, non-`BRANCH_MANAGER`, non-`DISTRIBUTOR`, non-`PROJECT_MANAGER` authenticated staff user, when the user submits `GET /api/projects/{projectId}/monetary-aids/{aidId}`, then the response is `403`.
- AC6: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-PRJ-036  
**Endpoints:** `GET /api/projects/{projectId}/monetary-aids/{aidId}`  
**Tests:** `tests/modules/project/monetary-aids/get.test.ts`

---

#### US-PRJ-016: Admin or finance manager updates a project monetary aid

**As an** `ADMIN` or `FINANCE_MANAGER` user
**I want** to update a project monetary aid
**So that** the aid reflects current plans

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `FINANCE_MANAGER` user and an existing project id and aid id, when the user submits `PATCH /api/projects/{projectId}/monetary-aids/{aidId}` with at least one field (`projectFundId`, `targetQuantity`, `amount`, `currency`, `description`), then the response is `200` with the updated monetary aid.
- AC2: Given a successful update, when the response is returned, then an audit row with `action = UPDATE`, `entityType = PROJECT_MONETARY_AID`, and `projectId` set to the project's id is written in the same transaction, with `oldValues` containing the previous aid record and `newValues` containing the updated aid record.
- AC3: Given a monetary aid whose `status = CANCELLED`, when the user submits `PATCH /api/projects/{projectId}/monetary-aids/{aidId}`, then the response is `400` with the message `Cancelled monetary aid cannot be updated`.
- AC4: Given a monetary aid whose `status = COMPLETED`, when the user submits `PATCH /api/projects/{projectId}/monetary-aids/{aidId}`, then the response is `400` with the message `Completed monetary aid cannot be updated`.
- AC5: Given a monetary aid that already has receipt rows (has been distributed), when the user submits `PATCH /api/projects/{projectId}/monetary-aids/{aidId}`, then the response is `400` with the message `Monetary aid cannot be updated after it has been distributed`.
- AC6: Given a `projectFundId` of `null`, when the request is validated, then the update clears the aid's `project_fund_id`.
- AC7: Given a `projectFundId` that does not correspond to a project fund of the project, when the request is processed, then the response is `404` with the message `Project fund not found`.
- AC8: Given an empty payload (`{}`), when the request is validated, then the response is `400` with the message `At least one field must be provided`.
- AC9: Given a payload that fails validation on any field, when the request is validated, then the response is `400` with a validation error on the offending field.
- AC10: Given a `{projectId}` that does not correspond to any project, when the request is processed, then the response is `404` with the message `Project not found`.
- AC11: Given a `{aidId}` that does not correspond to an aid of `{projectId}`, when the request is processed, then the response is `404` with the message `Project monetary aid not found`.
- AC12: Given a non-`ADMIN`, non-`FINANCE_MANAGER` authenticated staff user, when the user submits `PATCH /api/projects/{projectId}/monetary-aids/{aidId}`, then the response is `403`.
- AC13: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-PRJ-037, FR-PRJ-038, FR-PRJ-039
**Endpoints:** `PATCH /api/projects/{projectId}/monetary-aids/{aidId}`
**Tests:** `tests/modules/project/monetary-aids/update.test.ts`

##### Scenario S-PRJ-009: Updating a monetary aid after it has been distributed is refused

**Given** an authenticated `ADMIN` user
**And** a project monetary aid that has at least one row in `family_received_monetaries`
**When** the user submits `PATCH /api/projects/{projectId}/monetary-aids/{aidId}` with any valid field
**Then** the response is `400` with the message `Monetary aid cannot be updated after it has been distributed`
**And** the aid is unchanged
**And** no audit row is written

**Traceability:** FR-PRJ-039  
**Tests:** `tests/modules/project/monetary-aids/update-after-distribution.test.ts`

---

#### US-PRJ-017: Admin or finance manager cancels a project monetary aid

**As an** `ADMIN` or `FINANCE_MANAGER` user
**I want** to cancel a project monetary aid
**So that** the aid is marked as cancelled

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `FINANCE_MANAGER` user and an existing project id and aid id, when the user submits `PATCH /api/projects/{projectId}/monetary-aids/{aidId}/cancel`, then the response is `200` with the updated aid whose `status = CANCELLED`.
- AC2: Given a successful cancellation, when the response is returned, then an audit row with `action = CANCEL`, `entityType = PROJECT_MONETARY_AID`, and `projectId` set to the project's id is written in the same transaction, with `oldValues` containing the previous aid record and `newValues` containing the updated aid record.
- AC3: Given a monetary aid whose `status = CANCELLED`, when the user submits `PATCH /api/projects/{projectId}/monetary-aids/{aidId}/cancel`, then the response is `400` with the message `Project monetary aid is already cancelled`.
- AC4: Given a monetary aid whose `status = COMPLETED`, when the user submits `PATCH /api/projects/{projectId}/monetary-aids/{aidId}/cancel`, then the response is `400` with the message `Completed monetary aid cannot be cancelled`.
- AC5: Given a `{projectId}` that does not correspond to any project, when the request is processed, then the response is `404` with the message `Project not found`.
- AC6: Given a `{aidId}` that does not correspond to an aid of `{projectId}`, when the request is processed, then the response is `404` with the message `Project monetary aid not found`.
- AC7: Given a non-`ADMIN`, non-`FINANCE_MANAGER` authenticated staff user, when the user submits `PATCH /api/projects/{projectId}/monetary-aids/{aidId}/cancel`, then the response is `403`.
- AC8: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-PRJ-040, FR-PRJ-041  
**Endpoints:** `PATCH /api/projects/{projectId}/monetary-aids/{aidId}/cancel`  
**Tests:** `tests/modules/project/monetary-aids/cancel.test.ts`

---

### Project funds (`/api/project-funds`)

#### US-PRJ-018: Staff user lists project funds with calculated amounts

**As an** `ADMIN`, `FINANCE_MANAGER`, or `PROJECT_MANAGER` user
**I want** to list project funds with their allocated balance, total received, and total spent
**So that** I can review the fund positions

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user, when the user submits `GET /api/project-funds` with no query parameters, then the response is `200` with `data` containing up to 20 funds each with `allocatedBalance`, `totalReceived`, and `totalSpent` fields, and `meta` containing `{ page: 1, limit: 20, total, totalPages }`.
- AC2: Given the `projectId` query parameter, when the user submits `GET /api/project-funds?projectId=1`, then `data` contains only funds of that project and `meta.total` reflects the filtered count.
- AC3: Given the `financialAccountId` query parameter, when the user submits `GET /api/project-funds?financialAccountId=1`, then `data` contains only funds linked to that financial account.
- AC4: Given a `projectId` or `financialAccountId` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the offending field.
- AC5: Given an authenticated `PROJECT_MANAGER` user, when the user submits `GET /api/project-funds`, then `data` contains only funds whose `projects.project_manager_id` matches the caller's `id` and `meta.total` reflects the filtered count.
- AC6: Given a `page` and `limit` in the query, when the user submits `GET /api/project-funds?page=2&limit=10`, then `data` contains the second page of up to 10 funds and `meta.page` is `2`.
- AC7: Given a `limit` greater than 100, when the request is validated, then the response is `400` with a validation error on the `limit` field.
- AC8: Given an authenticated `FINANCE_MANAGER` user, when the user submits `GET /api/project-funds`, then the response is `200` with the same shape as the `ADMIN` response (no scoping).
- AC9: Given a non-`ADMIN`, non-`FINANCE_MANAGER`, non-`PROJECT_MANAGER` authenticated staff user, when the user submits `GET /api/project-funds`, then the response is `403`.
- AC10: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-PRJ-042, FR-PRJ-043, FR-PRJ-044  
**Endpoints:** `GET /api/project-funds`  
**Tests:** `tests/modules/project/project-funds/list.test.ts`

##### Scenario S-PRJ-010: Project manager lists funds and sees only their assigned projects

**Given** an authenticated `PROJECT_MANAGER` whose `id` is `U1`
**And** project `PR1` has `projectManagerId = U1` and fund `F1`
**And** project `PR2` has `projectManagerId = U2` and fund `F2`
**When** the user submits `GET /api/project-funds`
**Then** the response is `200`
**And** `data` contains `F1` and does not contain `F2`
**And** `meta.total` reflects only funds for projects assigned to `U1`

**Traceability:** FR-PRJ-044  
**Tests:** `tests/modules/project/project-funds/list-project-manager-scoping.test.ts`

---

#### US-PRJ-019: Staff user reads a single project fund with calculated amounts

**As an** `ADMIN`, `FINANCE_MANAGER`, or `PROJECT_MANAGER` user
**I want** to read a single project fund with its calculated amounts
**So that** I can view its position

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `FINANCE_MANAGER` user and an existing fund id, when the user submits `GET /api/project-funds/{fundId}`, then the response is `200` with the fund record including `allocatedBalance`, `totalReceived`, and `totalSpent`.
- AC2: Given an authenticated `PROJECT_MANAGER` whose `id` matches the fund's project's `projectManagerId`, when the user submits `GET /api/project-funds/{fundId}`, then the response is `200` with the fund record including the calculated amounts.
- AC3: Given an authenticated `PROJECT_MANAGER` whose `id` does not match the fund's project's `projectManagerId`, when the user submits `GET /api/project-funds/{fundId}`, then the response is `403` with the message `Forbidden`.
- AC4: Given a `{fundId}` that does not correspond to any fund, when the request is processed, then the response is `404` with the message `Project fund not found`.
- AC5: Given a `{fundId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `id` parameter.
- AC6: Given a non-`ADMIN`, non-`FINANCE_MANAGER`, non-`PROJECT_MANAGER` authenticated staff user, when the user submits `GET /api/project-funds/{fundId}`, then the response is `403`.
- AC7: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-PRJ-045, FR-PRJ-046  
**Endpoints:** `GET /api/project-funds/{fundId}`  
**Tests:** `tests/modules/project/project-funds/get.test.ts`

---

### Project expenses (`/api/project-expenses`)

#### US-PRJ-020: Staff user lists project expenses with filters

**As an** `ADMIN`, `FINANCE_MANAGER`, or `PROJECT_MANAGER` user
**I want** to list project expenses with filters and pagination
**So that** I can review project spending

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user, when the user submits `GET /api/project-expenses` with no query parameters, then the response is `200` with `data` containing up to 20 expenses and `meta` containing `{ page: 1, limit: 20, total, totalPages }`.
- AC2: Given the `projectFundId` query parameter, when the user submits `GET /api/project-expenses?projectFundId=1`, then `data` contains only expenses for that fund and `meta.total` reflects the filtered count.
- AC3: Given the `category` query parameter, when the user submits `GET /api/project-expenses?category=LOGISTICS`, then `data` contains only expenses with that category and `meta.total` reflects the filtered count.
- AC4: Given a `category` that is not one of the `ProjectExpenseCategory` enum values (`DIRECT_AID`, `PROCUREMENT`, `LOGISTICS`, `OPERATIONS`, `VOLUNTEERS`, `EMERGENCY`, `OTHER`), when the request is validated, then the response is `400` with a validation error on the `category` field.
- AC5: Given the `volunteerId` query parameter, when the user submits `GET /api/project-expenses?volunteerId=1`, then `data` contains only expenses linked to that volunteer.
- AC6: Given a `projectFundId` or `volunteerId` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the offending field.
- AC7: Given an authenticated `PROJECT_MANAGER` user, when the user submits `GET /api/project-expenses`, then `data` contains only expenses whose project's `project_manager_id` matches the caller's `id` and `meta.total` reflects the filtered count.
- AC8: Given a `page` and `limit` in the query, when the user submits `GET /api/project-expenses?page=2&limit=10`, then `data` contains the second page of up to 10 expenses and `meta.page` is `2`.
- AC9: Given a `limit` greater than 100, when the request is validated, then the response is `400` with a validation error on the `limit` field.
- AC10: Given an authenticated `FINANCE_MANAGER` user, when the user submits `GET /api/project-expenses`, then the response is `200` with the same shape as the `ADMIN` response (no scoping).
- AC11: Given a non-`ADMIN`, non-`FINANCE_MANAGER`, non-`PROJECT_MANAGER` authenticated staff user, when the user submits `GET /api/project-expenses`, then the response is `403`.
- AC12: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-PRJ-047, FR-PRJ-048  
**Endpoints:** `GET /api/project-expenses`  
**Tests:** `tests/modules/project/expenses/list.test.ts`

---

#### US-PRJ-021: Staff user reads a single project expense

**As an** `ADMIN`, `FINANCE_MANAGER`, or `PROJECT_MANAGER` user
**I want** to read a single project expense
**So that** I can view its details

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `FINANCE_MANAGER` user and an existing expense id, when the user submits `GET /api/project-expenses/{expenseId}`, then the response is `200` with the expense record.
- AC2: Given an authenticated `PROJECT_MANAGER` whose `id` matches the expense's project's `projectManagerId`, when the user submits `GET /api/project-expenses/{expenseId}`, then the response is `200` with the expense record.
- AC3: Given an authenticated `PROJECT_MANAGER` whose `id` does not match the expense's project's `projectManagerId`, when the user submits `GET /api/project-expenses/{expenseId}`, then the response is `403` with the message `Forbidden`.
- AC4: Given an `{expenseId}` that does not correspond to any expense, when the request is processed, then the response is `404` with the message `Project Expense not found`.
- AC5: Given an `{expenseId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `id` parameter.
- AC6: Given a non-`ADMIN`, non-`FINANCE_MANAGER`, non-`PROJECT_MANAGER` authenticated staff user, when the user submits `GET /api/project-expenses/{expenseId}`, then the response is `403`.
- AC7: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-PRJ-049, FR-PRJ-050
**Endpoints:** `GET /api/project-expenses/{expenseId}`
**Tests:** `tests/modules/project/expenses/get.test.ts`

---

#### US-PRJ-022: Staff user creates a project expense

**As an** `ADMIN`, `FINANCE_MANAGER`, or `PROJECT_MANAGER` user
**I want** to record a project expense
**So that** the fund's allocated balance and the financial account's balance are reduced accordingly

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN`, `FINANCE_MANAGER`, or `PROJECT_MANAGER` user and a valid payload (`projectFundId`, `category`, `amount` positive number, optional `description` up to 5000 characters), when the user submits `POST /api/project-expenses`, then the response is `201` with the created expense.
- AC2: Given a successful creation, when the response is returned, then in a single database transaction: the project fund's allocated balance is reduced by `amount`, the financial account's balance is reduced by `amount`, a `PROJECT_EXPENSE` financial transaction is created with `sourceAccountId = projectFund.financialAccountId`, `projectFundId`, `projectExpenseId = expense.id`, and `currency = financialAccount.currency`, the project fund's `updated_at` is touched, the expense row is created with `created_by_id` set to the acting user's id, and an audit row with `action = PROCESS` and `entityType = PROJECT_EXPENSE` is written with `oldValues` and `newValues` capturing the fund and account balances.
- AC3: Given a `category = VOLUNTEERS` and no `volunteerId` in the payload, when the request is processed, then the response is `400` with the message `Volunteer expenses must be paid through the stipend workflow` and no expense is created.
- AC4: Given a `projectFundId` that does not correspond to any project fund, when the request is processed, then the response is `404` with the message `Project fund not found`.
- AC5: Given a project fund whose project's `status` is not `ACTIVE`, when the request is processed, then the response is `400` with the message `Only active projects can have expenses recorded`.
- AC6: Given an authenticated `PROJECT_MANAGER` whose `id` does not match the project's `projectManagerId`, when the user submits `POST /api/project-expenses`, then the response is `403` with the message `Forbidden`.
- AC7: Given a project fund whose `allocatedBalance` is less than `amount`, when the request is processed, then the response is `400` with the message `Project fund has insufficient allocated funds (<currency>)` and no expense is created.
- AC8: Given a financial account whose `balance` is less than `amount`, when the request is processed, then the response is `400` with the message `Financial account has insufficient funds (<currency>)` and no expense is created.
- AC9: Given a financial account whose `isActive = false`, when the request is processed, then the response is `400` with the message `Financial account is inactive` and no expense is created.
- AC10: Given a payload that fails validation (`amount` zero or negative, invalid `category`, `description` longer than 5000 characters, `projectFundId` not a positive integer string), when the request is validated, then the response is `400` with a validation error on the offending field.
- AC11: Given a non-`ADMIN`, non-`FINANCE_MANAGER`, non-`PROJECT_MANAGER` authenticated staff user, when the user submits `POST /api/project-expenses`, then the response is `403`.
- AC12: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-PRJ-051, FR-PRJ-052, FR-PRJ-053, FR-PRJ-054, FR-PRJ-055, FR-PRJ-056  
**Endpoints:** `POST /api/project-expenses`  
**Tests:** `tests/modules/project/expenses/create.test.ts`

##### Scenario S-PRJ-011: Recording a volunteer-category expense without a volunteer is refused

**Given** an authenticated `ADMIN` user
**When** the user submits `POST /api/project-expenses` with `category = VOLUNTEERS` and no `volunteerId`
**Then** the response is `400` with the message `Volunteer expenses must be paid through the stipend workflow`
**And** no expense is created
**And** no financial transaction is created
**And** no audit row is written

**Traceability:** FR-PRJ-053  
**Tests:** `tests/modules/project/expenses/create-volunteer-without-volunteer.test.ts`

##### Scenario S-PRJ-012: Recording a project expense on a non-active project is refused

**Given** an authenticated `ADMIN` user
**And** a project `PR1` whose `status = COMPLETED`
**And** a project fund `F1` belonging to `PR1`
**When** the user submits `POST /api/project-expenses` with `projectFundId = F1`, a valid `category`, and a valid `amount`
**Then** the response is `400` with the message `Only active projects can have expenses recorded`
**And** no expense is created
**And** no financial transaction is created
**And** no balances are changed

**Traceability:** FR-PRJ-055  
**Tests:** `tests/modules/project/expenses/create-non-active-project.test.ts`

##### Scenario S-PRJ-013: Recording a project expense with insufficient fund balance is refused

**Given** an authenticated `ADMIN` user
**And** a project fund `F1` with `allocatedBalance = 100 USD`
**And** a financial account `A1` with `balance = 500 USD`
**When** the user submits `POST /api/project-expenses` with `projectFundId = F1`, a valid `category`, and `amount = 200`
**Then** the response is `400` with the message `Project fund has insufficient allocated funds (USD)`
**And** `F1`'s `allocatedBalance` remains 100
**And** `A1`'s `balance` remains 500
**And** no expense is created
**And** no financial transaction is created

**Traceability:** FR-PRJ-056  
**Tests:** `tests/modules/project/expenses/create-insufficient-fund.test.ts`

##### Scenario S-PRJ-014: Recording a project expense with insufficient bank balance is refused

**Given** an authenticated `ADMIN` user
**And** a project fund `F1` with `allocatedBalance = 500 USD`
**And** a financial account `A1` with `balance = 100 USD`
**When** the user submits `POST /api/project-expenses` with `projectFundId = F1`, a valid `category`, and `amount = 200`
**Then** the response is `400` with the message `Financial account has insufficient funds (USD)`
**And** `F1`'s `allocatedBalance` remains 500
**And** `A1`'s `balance` remains 100
**And** no expense is created
**And** no financial transaction is created

**Traceability:** FR-PRJ-056  
**Tests:** `tests/modules/project/expenses/create-insufficient-bank.test.ts`

##### Scenario S-PRJ-015: Recording a project expense locks the fund, project, and account rows before posting

**Given** an authenticated `ADMIN` user
**And** a project fund `F1` with `allocatedBalance = 500 USD`
**And** a financial account `A1` with `balance = 500 USD`
**When** the user submits `POST /api/project-expenses` with `projectFundId = F1`, a valid `category`, and `amount = 200`
**Then** the expense posting transaction executes with `SELECT … FOR UPDATE` on `financial_accounts`, `projects`, and `project_funds` rows in that order
**And** `F1`'s `allocatedBalance` becomes 300
**And** `A1`'s `balance` becomes 300
**And** a `PROJECT_EXPENSE` financial transaction is created with `sourceAccountId = A1`, `projectFundId = F1`, `projectExpenseId = expense.id`, `currency = A1.currency`, and `amount = 200`
**And** an audit row with `action = PROCESS`, `entityType = PROJECT_EXPENSE`, and `projectId` set to `F1.projectId` is written with `oldValues` and `newValues` capturing the balances before and after

**Traceability:** FR-PRJ-051, FR-PRJ-052, FR-PRJ-054  
**Tests:** `tests/modules/project/expenses/create-locking.test.ts`

---

## 3.7.2 Scenarios for complex flows (Given/When/Then)

| Scenario | Parent story | Summary |
|---|---|---|
| S-PRJ-001 | US-PRJ-003 | Creating a project with a duplicate name is refused |
| S-PRJ-002 | US-PRJ-003 | Assigning a non-project-manager user is refused |
| S-PRJ-003 | US-PRJ-003 | Assigning an inactive project manager is refused |
| S-PRJ-004 | US-PRJ-006 | Branch manager lists project parcel aids and sees only their branch's inventory stock |
| S-PRJ-005 | US-PRJ-008 | Creating a parcel aid on a non-active project is refused |
| S-PRJ-006 | US-PRJ-008 | Creating a duplicate parcel aid for the same template is refused |
| S-PRJ-007 | US-PRJ-013 | Creating a monetary aid on a non-active project is refused |
| S-PRJ-008 | US-PRJ-013 | Creating a monetary aid with a fund from another project is refused |
| S-PRJ-009 | US-PRJ-016 | Updating a monetary aid after it has been distributed is refused |
| S-PRJ-010 | US-PRJ-018 | Project manager lists funds and sees only their assigned projects |
| S-PRJ-011 | US-PRJ-022 | Recording a volunteer-category expense without a volunteer is refused |
| S-PRJ-012 | US-PRJ-022 | Recording a project expense on a non-active project is refused |
| S-PRJ-013 | US-PRJ-022 | Recording a project expense with insufficient fund balance is refused |
| S-PRJ-014 | US-PRJ-022 | Recording a project expense with insufficient bank balance is refused |
| S-PRJ-015 | US-PRJ-022 | Recording a project expense locks the fund, project, and account rows before posting |

---

## 3.7.3 Traceability Table (FR-ID ↔ story ↔ endpoint ↔ test)

| FR-ID | Story | Endpoints | Tests |
|---|---|---|---|
| FR-PRJ-001 | US-PRJ-001 | `GET /api/projects` | `tests/modules/project/projects/list.test.ts` |
| FR-PRJ-002 | US-PRJ-001 | `GET /api/projects` | `tests/modules/project/projects/list.test.ts` |
| FR-PRJ-003 | US-PRJ-002 | `GET /api/projects/{projectId}` | `tests/modules/project/projects/get.test.ts` |
| FR-PRJ-004 | US-PRJ-003 | `POST /api/projects` | `tests/modules/project/projects/create.test.ts` |
| FR-PRJ-005 | US-PRJ-003 | `POST /api/projects` | `tests/modules/project/projects/create.test.ts` |
| FR-PRJ-006 | US-PRJ-003 | `POST /api/projects` | `tests/modules/project/projects/create.test.ts`, `tests/modules/project/projects/create-duplicate-name.test.ts` |
| FR-PRJ-007 | US-PRJ-003 | `POST /api/projects` | `tests/modules/project/projects/create.test.ts`, `tests/modules/project/projects/create-invalid-manager-role.test.ts` |
| FR-PRJ-008 | US-PRJ-003 | `POST /api/projects` | `tests/modules/project/projects/create.test.ts`, `tests/modules/project/projects/create-inactive-manager.test.ts` |
| FR-PRJ-009 | US-PRJ-004 | `PATCH /api/projects/{projectId}` | `tests/modules/project/projects/update.test.ts` |
| FR-PRJ-010 | US-PRJ-004 | `PATCH /api/projects/{projectId}` | `tests/modules/project/projects/update.test.ts` |
| FR-PRJ-011 | US-PRJ-004 | `PATCH /api/projects/{projectId}` | `tests/modules/project/projects/update.test.ts` |
| FR-PRJ-012 | US-PRJ-005 | `PATCH /api/projects/{projectId}/cancel` | `tests/modules/project/projects/cancel.test.ts` |
| FR-PRJ-013 | US-PRJ-005 | `PATCH /api/projects/{projectId}/cancel` | `tests/modules/project/projects/cancel.test.ts` |
| FR-PRJ-014 | US-PRJ-006 | `GET /api/projects/{projectId}/parcel-aids`, `GET /api/projects/{projectId}/project-parcels` | `tests/modules/project/parcel-aids/list.test.ts` |
| FR-PRJ-015 | US-PRJ-006 | `GET /api/projects/{projectId}/parcel-aids`, `GET /api/projects/{projectId}/project-parcels` | `tests/modules/project/parcel-aids/list.test.ts` |
| FR-PRJ-016 | US-PRJ-006 | `GET /api/projects/{projectId}/parcel-aids`, `GET /api/projects/{projectId}/project-parcels` | `tests/modules/project/parcel-aids/list.test.ts`, `tests/modules/project/parcel-aids/list-branch-scoping.test.ts` |
| FR-PRJ-017 | US-PRJ-007 | `GET /api/projects/{projectId}/parcel-aids/{aidId}` | `tests/modules/project/parcel-aids/get.test.ts` |
| FR-PRJ-018 | US-PRJ-007 | `GET /api/projects/{projectId}/parcel-aids/{aidId}` | `tests/modules/project/parcel-aids/get.test.ts` |
| FR-PRJ-019 | US-PRJ-008 | `POST /api/projects/{projectId}/parcel-aids` | `tests/modules/project/parcel-aids/create.test.ts` |
| FR-PRJ-020 | US-PRJ-008 | `POST /api/projects/{projectId}/parcel-aids` | `tests/modules/project/parcel-aids/create.test.ts` |
| FR-PRJ-021 | US-PRJ-008 | `POST /api/projects/{projectId}/parcel-aids` | `tests/modules/project/parcel-aids/create.test.ts`, `tests/modules/project/parcel-aids/create-non-active-project.test.ts` |
| FR-PRJ-022 | US-PRJ-008 | `POST /api/projects/{projectId}/parcel-aids` | `tests/modules/project/parcel-aids/create.test.ts`, `tests/modules/project/parcel-aids/create-duplicate.test.ts` |
| FR-PRJ-023 | US-PRJ-009 | `PATCH /api/projects/{projectId}/parcel-aids/{aidId}` | `tests/modules/project/parcel-aids/update.test.ts` |
| FR-PRJ-024 | US-PRJ-009 | `PATCH /api/projects/{projectId}/parcel-aids/{aidId}` | `tests/modules/project/parcel-aids/update.test.ts` |
| FR-PRJ-025 | US-PRJ-009 | `PATCH /api/projects/{projectId}/parcel-aids/{aidId}` | `tests/modules/project/parcel-aids/update.test.ts` |
| FR-PRJ-026 | US-PRJ-010 | `PATCH /api/projects/{projectId}/parcel-aids/{aidId}/cancel` | `tests/modules/project/parcel-aids/cancel.test.ts` |
| FR-PRJ-027 | US-PRJ-010 | `PATCH /api/projects/{projectId}/parcel-aids/{aidId}/cancel` | `tests/modules/project/parcel-aids/cancel.test.ts` |
| FR-PRJ-028 | US-PRJ-011 | `PATCH /api/projects/{projectId}/parcels/{parcelTemplateId}/cancel` | `tests/modules/project/parcel-aids/cancel-parcel.test.ts` |
| FR-PRJ-029 | US-PRJ-012 | `GET /api/projects/{projectId}/parcels/{parcelTemplateId}` | `tests/modules/project/parcel-aids/get-parcel.test.ts` |
| FR-PRJ-030 | US-PRJ-013 | `POST /api/projects/{projectId}/monetary-aids` | `tests/modules/project/monetary-aids/create.test.ts` |
| FR-PRJ-031 | US-PRJ-013 | `POST /api/projects/{projectId}/monetary-aids` | `tests/modules/project/monetary-aids/create.test.ts` |
| FR-PRJ-032 | US-PRJ-013 | `POST /api/projects/{projectId}/monetary-aids` | `tests/modules/project/monetary-aids/create.test.ts`, `tests/modules/project/monetary-aids/create-non-active-project.test.ts` |
| FR-PRJ-033 | US-PRJ-013 | `POST /api/projects/{projectId}/monetary-aids` | `tests/modules/project/monetary-aids/create.test.ts`, `tests/modules/project/monetary-aids/create-fund-wrong-project.test.ts` |
| FR-PRJ-034 | US-PRJ-014 | `GET /api/projects/{projectId}/monetary-aids` | `tests/modules/project/monetary-aids/list.test.ts` |
| FR-PRJ-035 | US-PRJ-014 | `GET /api/projects/{projectId}/monetary-aids` | `tests/modules/project/monetary-aids/list.test.ts` |
| FR-PRJ-036 | US-PRJ-015 | `GET /api/projects/{projectId}/monetary-aids/{aidId}` | `tests/modules/project/monetary-aids/get.test.ts` |
| FR-PRJ-037 | US-PRJ-016 | `PATCH /api/projects/{projectId}/monetary-aids/{aidId}` | `tests/modules/project/monetary-aids/update.test.ts` |
| FR-PRJ-038 | US-PRJ-016 | `PATCH /api/projects/{projectId}/monetary-aids/{aidId}` | `tests/modules/project/monetary-aids/update.test.ts` |
| FR-PRJ-039 | US-PRJ-016 | `PATCH /api/projects/{projectId}/monetary-aids/{aidId}` | `tests/modules/project/monetary-aids/update.test.ts`, `tests/modules/project/monetary-aids/update-after-distribution.test.ts` |
| FR-PRJ-040 | US-PRJ-017 | `PATCH /api/projects/{projectId}/monetary-aids/{aidId}/cancel` | `tests/modules/project/monetary-aids/cancel.test.ts` |
| FR-PRJ-041 | US-PRJ-017 | `PATCH /api/projects/{projectId}/monetary-aids/{aidId}/cancel` | `tests/modules/project/monetary-aids/cancel.test.ts` |
| FR-PRJ-042 | US-PRJ-018 | `GET /api/project-funds` | `tests/modules/project/project-funds/list.test.ts` |
| FR-PRJ-043 | US-PRJ-018 | `GET /api/project-funds` | `tests/modules/project/project-funds/list.test.ts` |
| FR-PRJ-044 | US-PRJ-018 | `GET /api/project-funds` | `tests/modules/project/project-funds/list.test.ts`, `tests/modules/project/project-funds/list-project-manager-scoping.test.ts` |
| FR-PRJ-045 | US-PRJ-019 | `GET /api/project-funds/{fundId}` | `tests/modules/project/project-funds/get.test.ts` |
| FR-PRJ-046 | US-PRJ-019 | `GET /api/project-funds/{fundId}` | `tests/modules/project/project-funds/get.test.ts` |
| FR-PRJ-047 | US-PRJ-020 | `GET /api/project-expenses` | `tests/modules/project/expenses/list.test.ts` |
| FR-PRJ-048 | US-PRJ-020 | `GET /api/project-expenses` | `tests/modules/project/expenses/list.test.ts` |
| FR-PRJ-049 | US-PRJ-021 | `GET /api/project-expenses/{expenseId}` | `tests/modules/project/expenses/get.test.ts` |
| FR-PRJ-050 | US-PRJ-021 | `GET /api/project-expenses/{expenseId}` | `tests/modules/project/expenses/get.test.ts` |
| FR-PRJ-051 | US-PRJ-022 | `POST /api/project-expenses` | `tests/modules/project/expenses/create.test.ts`, `tests/modules/project/expenses/create-locking.test.ts` |
| FR-PRJ-052 | US-PRJ-022 | `POST /api/project-expenses` | `tests/modules/project/expenses/create.test.ts`, `tests/modules/project/expenses/create-locking.test.ts` |
| FR-PRJ-053 | US-PRJ-022 | `POST /api/project-expenses` | `tests/modules/project/expenses/create.test.ts`, `tests/modules/project/expenses/create-volunteer-without-volunteer.test.ts` |
| FR-PRJ-054 | US-PRJ-022 | `POST /api/project-expenses` | `tests/modules/project/expenses/create.test.ts`, `tests/modules/project/expenses/create-locking.test.ts` |
| FR-PRJ-055 | US-PRJ-022 | `POST /api/project-expenses` | `tests/modules/project/expenses/create.test.ts`, `tests/modules/project/expenses/create-non-active-project.test.ts` |
| FR-PRJ-056 | US-PRJ-022 | `POST /api/project-expenses` | `tests/modules/project/expenses/create.test.ts`, `tests/modules/project/expenses/create-insufficient-fund.test.ts`, `tests/modules/project/expenses/create-insufficient-bank.test.ts` |
| FR-PRJ-057 | US-PRJ-006 | `GET /api/projects/{projectId}/parcel-aids`, `GET /api/projects/{projectId}/project-parcels` | `tests/modules/project/parcel-aids/list.test.ts` |
| FR-PRJ-058 | US-PRJ-007 | `GET /api/projects/{projectId}/parcel-aids/{aidId}` | `tests/modules/project/parcel-aids/get.test.ts` |
| FR-PRJ-059 | US-PRJ-012 | `GET /api/projects/{projectId}/parcels/{parcelTemplateId}` | `tests/modules/project/parcel-aids/get-parcel.test.ts` |
| FR-PRJ-060 | US-PRJ-014 | `GET /api/projects/{projectId}/monetary-aids` | `tests/modules/project/monetary-aids/list.test.ts` |
| FR-PRJ-061 | US-PRJ-018 | `GET /api/project-funds` | `tests/modules/project/project-funds/list.test.ts` |
| FR-PRJ-062 | US-PRJ-019 | `GET /api/project-funds/{fundId}` | `tests/modules/project/project-funds/get.test.ts` |
| FR-PRJ-063 | US-PRJ-020 | `GET /api/project-expenses` | `tests/modules/project/expenses/list.test.ts` |
| FR-PRJ-064 | US-PRJ-022 | `POST /api/project-expenses` | `tests/modules/project/expenses/create.test.ts` |

---

## 3.7.4 Functional Requirements (reference list)

| FR-ID | Requirement |
|---|---|
| FR-PRJ-001 | The system shall list projects publicly with pagination (`page` default 1, `limit` default 20, maximum 100), `search`, and `status` filters. |
| FR-PRJ-002 | The system shall validate the `status` filter as a `ProjectStatus` enum value and the `limit` as not exceeding 100. |
| FR-PRJ-003 | The system shall return a single project publicly by id, or `404` with the message `Project not found` when no such project exists. |
| FR-PRJ-004 | The system shall allow `ADMIN` and `BRANCH_MANAGER` to create a project and shall write an audit row with `action = CREATE` and `entityType = PROJECT` in the same transaction, with `projectId` set to the new project's id. |
| FR-PRJ-005 | The system shall set `created_by_id` on a new project to the acting user's id and default `status` to `DRAFT`. |
| FR-PRJ-006 | The system shall reject project creation when a project with the same `name` already exists, returning `409` with the message `A project with this name already exists`. |
| FR-PRJ-007 | The system shall reject project creation or update when `projectManagerId` refers to a user whose role is not `PROJECT_MANAGER`, returning `400` with the message `Assigned user is not a project manager`. |
| FR-PRJ-008 | The system shall reject project creation or update when `projectManagerId` refers to an inactive user, returning `400` with the message `Assigned project manager is inactive`. |
| FR-PRJ-009 | The system shall allow `ADMIN` and `BRANCH_MANAGER` to update a project's `name`, `description`, `startDate`, `endDate`, `status`, and `projectManagerId`, and shall write an audit row with `action = UPDATE` and `entityType = PROJECT`, with `oldValues` and `newValues`. |
| FR-PRJ-010 | The system shall reject a project update when the new `name` already belongs to another project, returning `409`. |
| FR-PRJ-011 | The system shall allow clearing a project's `project_manager_id` by passing `projectManagerId = null` in an update. |
| FR-PRJ-012 | The system shall allow only `ADMIN` to cancel a project via `PATCH /api/projects/{projectId}/cancel`, setting `status = CANCELLED` and writing an audit row with `action = CANCEL` and `entityType = PROJECT`. |
| FR-PRJ-013 | The system shall record `oldValues = { status }` and `newValues = { status }` in the cancellation audit row. |
| FR-PRJ-014 | The system shall list a project's parcel aids to `ADMIN`, `BRANCH_MANAGER`, `DISTRIBUTOR`, `INVENTORY_MANAGER`, and `PROJECT_MANAGER`, including each aid's inventory stock information. |
| FR-PRJ-015 | The system shall reject project parcel-aid listing when the caller is a `PROJECT_MANAGER` whose `id` does not match the project's `projectManagerId`, returning `403`. |
| FR-PRJ-016 | The system shall restrict the inventory stock information returned in project parcel-aid listing and detail to inventories in the `BRANCH_MANAGER`'s branch, and shall reject a `BRANCH_MANAGER` with no assigned branch with `403`. |
| FR-PRJ-017 | The system shall return a single project parcel aid to `ADMIN`, `BRANCH_MANAGER`, `DISTRIBUTOR`, `INVENTORY_MANAGER`, and `PROJECT_MANAGER`, including its inventory stock information, or `404` with the message `Project parcel aid not found`. |
| FR-PRJ-018 | The system shall apply the same `PROJECT_MANAGER` and `BRANCH_MANAGER` scoping rules to `GET /api/projects/{projectId}/parcel-aids/{aidId}` as to the list. |
| FR-PRJ-019 | The system shall allow `ADMIN` and `INVENTORY_MANAGER` to create a project parcel aid and shall write an audit row with `action = CREATE` and `entityType = PROJECT_PARCEL_AID` in the same transaction. |
| FR-PRJ-020 | The system shall default the created parcel aid's `status` to `PENDING`. |
| FR-PRJ-021 | The system shall reject parcel aid creation when the project's `status` is not `ACTIVE`, returning `400` with the message `Only active projects can have parcel aids created`. |
| FR-PRJ-022 | The system shall reject parcel aid creation when the `(projectId, parcelTemplateId)` pair already has an aid row, returning `409` with the message `This parcel template already has an aid target for the project`. |
| FR-PRJ-023 | The system shall allow `ADMIN` and `INVENTORY_MANAGER` to update a project parcel aid's `parcelTemplateId` or `targetQuantity` and shall write an audit row with `action = UPDATE` and `entityType = PROJECT_PARCEL_AID`. |
| FR-PRJ-024 | The system shall reject a parcel aid update when the aid's `status = CANCELLED`, returning `400` with the message `Cancelled parcel aid cannot be updated`. |
| FR-PRJ-025 | The system shall reject a parcel aid update when the new `parcelTemplateId` does not correspond to an existing parcel template (and differs from the current one), returning `404` with the message `Parcel template not found`. |
| FR-PRJ-026 | The system shall allow `ADMIN` and `INVENTORY_MANAGER` to cancel a project parcel aid, setting `status = CANCELLED` and writing an audit row with `action = CANCEL` and `entityType = PROJECT_PARCEL_AID`. |
| FR-PRJ-027 | The system shall record `{ projectStatus, projectParcel }` in `oldValues` and `newValues` for parcel aid update and cancel audit rows. |
| FR-PRJ-028 | The system shall allow `ADMIN` and `INVENTORY_MANAGER` to cancel a project parcel target via `PATCH /api/projects/{projectId}/parcels/{parcelTemplateId}/cancel`, setting `status = CANCELLED` and writing an audit row with `action = CANCEL` and `entityType = PROJECT_PARCEL_AID`, with `oldValues = { status }` and `newValues = { status: "CANCELLED" }`. |
| FR-PRJ-029 | The system shall return a single project parcel target by template to `ADMIN`, `BRANCH_MANAGER`, `DISTRIBUTOR`, `INVENTORY_MANAGER`, and `PROJECT_MANAGER`, with `BRANCH_MANAGER` stock scoping and `PROJECT_MANAGER` project-manager scoping, or `404` with the message `Project parcel not found`. |
| FR-PRJ-030 | The system shall allow `ADMIN` and `FINANCE_MANAGER` to create a project monetary aid and shall write an audit row with `action = CREATE` and `entityType = PROJECT_MONETARY_AID` in the same transaction. |
| FR-PRJ-031 | The system shall default the created monetary aid's `status` to `ACTIVE` and `targetQuantity` to 1. |
| FR-PRJ-032 | The system shall reject monetary aid creation when the project's `status` is not `ACTIVE`, returning `400` with the message `Only active projects can have monetary aid created`. |
| FR-PRJ-033 | The system shall reject monetary aid creation when `projectFundId` is non-null and does not correspond to a project fund of the project, returning `404` with the message `Project fund not found`. |
| FR-PRJ-034 | The system shall list a project's monetary aids to `ADMIN`, `FINANCE_MANAGER`, `BRANCH_MANAGER`, `DISTRIBUTOR`, and `PROJECT_MANAGER`, including each aid's fund balance, total received, total spent, and account balance when the aid has a fund. |
| FR-PRJ-035 | The system shall reject project monetary-aid listing when the caller is a `PROJECT_MANAGER` whose `id` does not match the project's `projectManagerId`, returning `403`. |
| FR-PRJ-036 | The system shall return a single project monetary aid to `ADMIN`, `FINANCE_MANAGER`, `BRANCH_MANAGER`, `DISTRIBUTOR`, and `PROJECT_MANAGER`, or `404` with the message `Project monetary aid not found`. |
| FR-PRJ-037 | The system shall allow `ADMIN` and `FINANCE_MANAGER` to update a project monetary aid's `projectFundId`, `targetQuantity`, `amount`, `currency`, or `description`, and shall write an audit row with `action = UPDATE` and `entityType = PROJECT_MONETARY_AID`. |
| FR-PRJ-038 | The system shall reject a monetary aid update when the aid's `status = CANCELLED` or `status = COMPLETED`, or when the aid already has receipt rows (`hasReceipts = true`), returning `400` with the appropriate message. |
| FR-PRJ-039 | The system shall clear a monetary aid's `project_fund_id` when the update payload sets `projectFundId = null`, and shall reject an update whose `projectFundId` refers to a fund from another project with `404`. |
| FR-PRJ-040 | The system shall allow `ADMIN` and `FINANCE_MANAGER` to cancel a project monetary aid, setting `status = CANCELLED` and writing an audit row with `action = CANCEL` and `entityType = PROJECT_MONETARY_AID`. |
| FR-PRJ-041 | The system shall reject a monetary aid cancellation when the aid's `status = CANCELLED` (`Project monetary aid is already cancelled`) or `status = COMPLETED` (`Completed monetary aid cannot be cancelled`). |
| FR-PRJ-042 | The system shall list project funds to `ADMIN`, `FINANCE_MANAGER`, and `PROJECT_MANAGER` with pagination and `projectId` and `financialAccountId` filters, and shall include `allocatedBalance`, `totalReceived`, and `totalSpent` on each item. |
| FR-PRJ-043 | The system shall validate the `projectId`, `financialAccountId`, `page`, and `limit` query parameters and reject invalid values with a validation error. |
| FR-PRJ-044 | The system shall restrict project fund listing for a `PROJECT_MANAGER` to funds whose project's `project_manager_id` matches the caller's `id`. |
| FR-PRJ-045 | The system shall return a single project fund to `ADMIN` and `FINANCE_MANAGER` with `allocatedBalance`, `totalReceived`, and `totalSpent`, or `404` with the message `Project fund not found`. |
| FR-PRJ-046 | The system shall reject `GET /api/project-funds/{fundId}` when the caller is a `PROJECT_MANAGER` whose `id` does not match the fund's project's `projectManagerId`, returning `403` with the message `Forbidden`. |
| FR-PRJ-047 | The system shall list project expenses to `ADMIN`, `FINANCE_MANAGER`, and `PROJECT_MANAGER` with pagination and `projectFundId`, `category`, and `volunteerId` filters. |
| FR-PRJ-048 | The system shall restrict project expense listing for a `PROJECT_MANAGER` to expenses whose project's `project_manager_id` matches the caller's `id`. |
| FR-PRJ-049 | The system shall return a single project expense to `ADMIN`, `FINANCE_MANAGER`, and `PROJECT_MANAGER` (with `PROJECT_MANAGER` scoping to the caller's projects), or `404` with the message `Project Expense not found`. |
| FR-PRJ-050 | The system shall reject `GET /api/project-expenses/{expenseId}` when the caller is a `PROJECT_MANAGER` whose `id` does not match the expense's project's `projectManagerId`, returning `403` with the message `Forbidden`. |
| FR-PRJ-051 | The system shall allow `ADMIN`, `FINANCE_MANAGER`, and `PROJECT_MANAGER` (scoped to the caller's projects) to create a project expense and shall post it in a single database transaction that locks the financial account, the project, and the project fund before reading balances. |
| FR-PRJ-052 | The system shall create a `PROJECT_EXPENSE` financial transaction linked to the expense, the fund, and the source account, with `currency = financialAccount.currency` and `amount = data.amount`, and shall write an audit row with `action = PROCESS`, `entityType = PROJECT_EXPENSE`, and `projectId` set to the fund's project, with `oldValues` and `newValues` capturing the fund and account balances. |
| FR-PRJ-053 | The system shall reject a project expense creation when `category = VOLUNTEERS` and `volunteerId` is not provided, returning `400` with the message `Volunteer expenses must be paid through the stipend workflow`. |
| FR-PRJ-054 | The system shall reduce the project fund's `allocatedBalance` and the financial account's `balance` by the expense amount, and shall reject the expense when either balance is insufficient, returning `400` with the message `Project fund has insufficient allocated funds (<currency>)` or `Financial account has insufficient funds (<currency>)` as appropriate. |
| FR-PRJ-055 | The system shall reject a project expense creation when the fund's project's `status` is not `ACTIVE`, returning `400` with the message `Only active projects can have expenses recorded`, and when the financial account's `isActive = false`, returning `400` with the message `Financial account is inactive`. |
| FR-PRJ-056 | The system shall reject `POST /api/project-expenses` when the caller is a `PROJECT_MANAGER` whose `id` does not match the fund's project's `projectManagerId`, returning `403` with the message `Forbidden`. |
| FR-PRJ-057 | The system shall apply the `PROJECT_MANAGER` project-manager scoping to `GET /api/projects/{projectId}/project-parcels` (alias of the parcel-aid list). |
| FR-PRJ-058 | The system shall reject parcel-aid detail when the aid does not belong to the project in the path, returning `404` with the message `Project parcel aid not found`. |
| FR-PRJ-059 | The system shall reject a monetary-aid update when the aid has already been distributed (`hasReceipts = true`), returning `400` with the message `Monetary aid cannot be updated after it has been distributed`. |
| FR-PRJ-060 | The system shall reject `GET /api/projects/{projectId}/monetary-aids/{aidId}` when the aid does not belong to the project in the path, returning `404` with the message `Project monetary aid not found`. |
| FR-PRJ-061 | The system shall return `meta` pagination on `GET /api/project-funds` with `page` and `limit` reflecting the query and `total` reflecting the filtered count. |
| FR-PRJ-062 | The system shall return `meta` pagination on `GET /api/project-expenses` with `page` and `limit` reflecting the query and `total` reflecting the filtered count. |
| FR-PRJ-063 | The system shall validate the `category` filter on `GET /api/project-expenses` as a `ProjectExpenseCategory` enum value. |
| FR-PRJ-064 | The system shall reject `POST /api/project-expenses` when the caller is not `ADMIN`, `FINANCE_MANAGER`, or `PROJECT_MANAGER`, returning `403`. |

---

## 3.7.5 Known gaps and notes

- **`description` nullability on monetary aid update:** the `updateProjectMonetaryAidSchema` allows `description` to be `null`. The service's `update` handler checks `data.description !== undefined` and forwards it; `null` is forwarded as `description: null` which the database column accepts. US-PRJ-016 does not add an explicit acceptance criterion for `description = null` clearing the field, but the behaviour is covered implicitly by FR-PRJ-037. Tests should verify `null` is accepted and persisted.
- **`projectManagerId = null` on update:** the `updateProjectSchema` allows `projectManagerId: null`, and the service's `update` handler computes `projectManagerId = data.projectManagerId === undefined || data.projectManagerId === null ? data.projectManagerId : parseId(data.projectManagerId)`. The update payload passes `projectManagerId` only when `data.projectManagerId !== undefined`, so `null` is forwarded to clear the field. US-PRJ-004 AC7 documents this. Tests should verify `null` clears `project_manager_id`.
- **Project list ordering:** the API specification does not document the ordering of the project list. Tests should not assert a specific order unless the repository establishes one.
- **`GET /api/projects/{projectId}/parcel-aids` vs `GET /api/projects/{projectId}/project-parcels`:** both routes map to `parcelAidController.findAll`. The story US-PRJ-006 covers both endpoints; tests should exercise both and verify the same handler behaviour.
- **`GET /api/projects/{projectId}/parcels/{parcelTemplateId}` vs `GET /api/projects/{projectId}/parcel-aids/{aidId}`:** these are two different views of a project's parcel aid. The first selects by `(projectId, parcelTemplateId)` and the second by `(projectId, aidId)`. US-PRJ-007 covers the aid-id view; US-PRJ-012 covers the template-id view. The response shapes may differ in the inventory stock fields; tests should assert the presence of the stock information and the `404` message `Project parcel not found` for the template view and `Project parcel aid not found` for the aid view.
- **`BRANCH_MANAGER` branch scoping on parcel-aid listing:** the service's `inventoryBranchScope(actor)` throws `403` when a `BRANCH_MANAGER` has no assigned branch. This applies to `listByProject`, `getAidById`, `getParcel`, and `getProjectParcels`. US-PRJ-006 and US-PRJ-007 capture this. Note that the `ADMIN`, `INVENTORY_MANAGER`, `DISTRIBUTOR`, and `PROJECT_MANAGER` paths pass `undefined` as the branch scope and see all inventory stock.
- **`PROJECT_MANAGER` project-manager scoping on monetary aids:** the `getProject` helper checks `actor.role === UserRole.PROJECT_MANAGER && project.projectManagerId?.toString() !== actor.sub` and throws `403`. This applies to `listByProject` and `getById`. The create, update, and cancel handlers are gated by route-level `authorize` to `ADMIN` and `FINANCE_MANAGER`, so a `PROJECT_MANAGER` cannot reach them. US-PRJ-013, US-PRJ-016, and US-PRJ-017 are consistent with this.
- **`PROJECT_MANAGER` project-manager scoping on parcel aids:** the `authorizeProjectAccess` helper is called on `listByProject` and `getAidById` (but not on the template-based `getParcel` and `getProjectParcels`, which use `inventoryBranchScope` only). This is inconsistent: a `PROJECT_MANAGER` could call `GET /api/projects/{projectId}/project-parcels` for a project they do not manage. US-PRJ-006 AC3 and US-PRJ-012 AC2 document the behaviour as currently implemented. This should be raised as an issue: either `authorizeProjectAccess` should be applied to all four read handlers, or the API specification should document the difference. The story set records the behaviour as implemented and flags the inconsistency here.
- **`PROJECT_MANAGER` project-manager scoping on project expenses:** the `list` handler adds `projectManagerId: parseId(requestUser.sub)` to the filters when the caller is a `PROJECT_MANAGER`, and `getById` checks the fund's project's `projectManagerId`. The create handler does the same check. US-PRJ-020, US-PRJ-021, and US-PRJ-022 capture this.
- **`ProjectExpenseCategory.VOLUNTEERS` with `volunteerId`:** the create handler's check is `data.category === ProjectExpenseCategory.VOLUNTEERS && data.volunteerId === undefined`. The route schema `createProjectExpenseSchema` does **not** include a `volunteerId` field, so the controller cannot pass `volunteerId` from the request body. This means **every** `POST /api/project-expenses` with `category = VOLUNTEERS` will fail with `400` because `volunteerId` is always `undefined` at the service call from the HTTP layer. The only way `volunteerId` can be supplied is through the internal service call from the volunteer stipend workflow (which passes `transaction` and `volunteerId`). US-PRJ-022 AC3 captures this; the note here records the gap so reviewers understand why a `VOLUNTEERS` expense cannot be created through `POST /api/project-expenses`.
- **Project fund balance calculation:** the `withCalculatedAmounts` helper computes `allocatedBalance`, `totalReceived`, and `totalSpent` from the fund repository's aggregation queries. The exact formulas are defined in the repository and are not enumerated in the API specification. Tests should assert the calculated values are present and reflect the fund's transactions, rather than assuming a specific formula. The fund's allocated balance after a project expense is the fund's allocated amount minus the fund's total spent; the test in S-PRJ-015 asserts the specific balance change for a single expense.
- **`project_expenses.volunteer_id`:** the column is nullable and there is no route-level way to set it through `POST /api/project-expenses`. It is set by the volunteer stipend workflow (`volunteerController.payStipend` in the volunteers module). US-PRJ-020's `volunteerId` filter is used to find expenses linked to a volunteer from that workflow.
- **`listByProject` monetary aids fund snapshot:** the `listByProject` handler calls `projectFundRepository.findById` for each unique fund id and computes the fund's `balance`, `totalReceived`, `totalSpent`, and `financialAccount.balance` for each. The story US-PRJ-014 AC2 captures this. Tests should assert the presence and consistency of these calculated fields, and that the aid's `projectFund` object is omitted when `projectFundId === null`.
- **Monetary aid `currency` nullability:** the schema allows `currency` to be `null`. The story does not add a specific acceptance criterion for `currency = null` on create; FR-PRJ-030 does not require `currency` to be non-null. Tests should verify `null` is accepted and persisted on create and update.
- **Audit `projectId` on project expenses:** the create handler writes the audit row with `projectId: projectFund.projectId`. This places the audit row in the project's audit trail. US-PRJ-022 AC2 captures this. Tests should assert `audit_logs.project_id` equals the fund's project id.

---

## Change log

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-14 | — | Initial project module functional requirements. Twenty-two stories, fifteen scenarios, sixty-four FRs covering projects, parcel aids (both aid-id and template-id views), monetary aids, project funds, and project expenses, including the fund and account balance-locking flow for expense posting, the `PROJECT_MANAGER` project-manager scoping, and the `BRANCH_MANAGER` inventory stock scoping. |