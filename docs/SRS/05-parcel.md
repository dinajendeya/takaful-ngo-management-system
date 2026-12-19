# Parcels — Functional Requirements

**Module:** `src/modules/parcels/`
**Submodules:** `parcels` (parcel templates)
**Endpoints covered:** 5 (see `docs/API-specification.md`)
**Authorization reference:** `docs/authorization.md` §4.5
**Stories:** 6 · **Scenarios:** 6 · **FRs:** 18

---

## 3.5.1 User Stories (with acceptance criteria)

### Parcel templates (`/api/templates`)

#### US-PCL-001 — Authenticated staff user lists parcel templates

**As an** authenticated staff user
**I want** to list parcel templates with category, search, status, and pagination
**So that** I can browse the parcel catalog

**Acceptance criteria**

- AC1: Given an authenticated staff user, when the user submits `GET /api/templates` with no query parameters, then the response is `200` with `data` containing up to 20 templates and `meta` containing `{ page: 1, limit: 20, total, totalPages }`.
- AC2: Given the `search` query parameter, when the user submits `GET /api/templates?search=ramadan`, then `data` contains only templates whose searchable fields match `ramadan` and `meta.total` reflects the filtered count.
- AC3: Given the `status` query parameter, when the user submits `GET /api/templates?status=ACTIVE`, then `data` contains only templates whose `status = ACTIVE` and `meta.total` reflects the filtered count.
- AC4: Given a `status` that is not one of the `ParcelTemplateStatus` enum values (`DRAFT`, `ACTIVE`, `ARCHIVED`), when the request is validated, then the response is `400` with a validation error on the `status` field.
- AC5: Given a `page` and `limit` in the query, when the user submits `GET /api/templates?page=2&limit=10`, then `data` contains the second page of up to 10 templates and `meta.page` is `2`.
- AC6: Given a `limit` greater than 100, when the request is validated, then the response is `400` with a validation error on the `limit` field.
- AC7: Given a `search` shorter than 1 character or longer than 150 characters, when the request is validated, then the response is `400` with a validation error on the `search` field.
- AC8: Given a request without a valid access token, when the request is processed, then the response is `401`.
- AC9: Given `categoryId` is a positive integer string, when the user submits `GET /api/templates?categoryId=<categoryId>`, then only templates assigned to that category are returned and `meta.total` reflects the filtered count.
- AC10: Given `categoryId` is not a positive integer string, when the request is validated, then the response is `400`.
- AC11: Each returned template includes a category summary containing `id`, `name`, and `description`.

**Traceability:** FR-PCL-001, FR-PCL-002
**Endpoints:** `GET /api/templates`
**Tests:** `tests/modules/parcels/list.test.ts`

---

#### US-PCL-002 — Authenticated staff user reads a single parcel template

**As an** authenticated staff user
**I want** to read a single parcel template
**So that** I can view its items and status

**Acceptance criteria**

- AC1: Given an authenticated staff user and an existing template id, when the user submits `GET /api/templates/{templateId}`, then the response is `200` with the template record including its category summary and item lines.
- AC2: Given a `{templateId}` that does not correspond to any template, when the request is processed, then the response is `404` with the message `Parcel template not found`.
- AC3: Given a `{templateId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `templateId` parameter.
- AC4: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-PCL-003
**Endpoints:** `GET /api/templates/{templateId}`
**Tests:** `tests/modules/parcels/get.test.ts`

---

#### US-PCL-003 — Admin, branch manager, or inventory manager creates a parcel template

**As an** `ADMIN`, `BRANCH_MANAGER`, or `INVENTORY_MANAGER` user
**I want** to create a parcel template with a list of items and quantities
**So that** the template can be used for inventory, projects, and donations

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN`, `BRANCH_MANAGER`, or `INVENTORY_MANAGER` user and a valid payload (`name`, positive integer string `categoryId`, optional `description`, `items` array of at least one `{ itemId, quantity }`, optional `status`), when the user submits `POST /api/templates`, then the response is `201` with the created template including its category summary and item lines.
- AC2: Given a successful creation, when the response is returned, then the template is created with `created_by_id` set to the acting user's id, and the default `status = DRAFT` when no `status` is provided.
- AC3: Given a successful creation, when the response is returned, then an audit row with `action = CREATE` and `entityType = PARCEL` is written in the same transaction.
- AC4: Given a `name` that already exists on another template, when the request is processed, then the response is `409` with the message `A parcel template with this name already exists` and no template is created.
- AC5: Given an `items` array where any `itemId` does not correspond to an existing item, when the request is processed, then the response is `404` with the message `Item with ID <itemId> not found` and no template is created.
- AC6: Given an `items` array that is empty, when the request is validated, then the response is `400` with a validation error on the `items` field.
- AC7: Given an `items` entry whose `quantity` is zero or negative, when the request is validated, then the response is `400` with a validation error on the `quantity` field.
- AC8: Given an `items` entry whose `itemId` is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `itemId` field.
- AC9: Given a `name` shorter than 1 character or longer than 150 characters, when the request is validated, then the response is `400` with a validation error on the `name` field.
- AC10: Given a `description` longer than 5000 characters, when the request is validated, then the response is `400` with a validation error on the `description` field.
- AC11: Given a `status` that is not one of the `ParcelTemplateStatus` enum values (`DRAFT`, `ACTIVE`, `ARCHIVED`), when the request is validated, then the response is `400` with a validation error on the `status` field.
- AC12: Given a non-`ADMIN`, non-`BRANCH_MANAGER`, non-`INVENTORY_MANAGER` authenticated staff user, when the user submits `POST /api/templates`, then the response is `403`.
- AC13: Given a request without a valid access token, when the request is processed, then the response is `401`.
- AC14: Given a `categoryId` that does not correspond to a non-deleted category, when the request is processed, then the response is `404` with the message `Category not found` and no template is created.
- AC15: Given a `categoryId` that is not a positive integer string, when the request is validated, then the response is `400`.

**Traceability:** FR-PCL-004, FR-PCL-005, FR-PCL-006, FR-PCL-007, FR-PCL-008
**Endpoints:** `POST /api/templates`
**Tests:** `tests/modules/parcels/create.test.ts`

##### Scenario S-PCL-001 — Creating a template with a duplicate name is refused

**Given** an authenticated `ADMIN` user
**And** a parcel template already exists with `name = "Ramadan Basket"`
**When** the user submits `POST /api/templates` with `name = "Ramadan Basket"` and an otherwise valid payload
**Then** the response is `409` with the message `A parcel template with this name already exists`
**And** no template is created
**And** no audit row is written

**Traceability:** FR-PCL-006
**Tests:** `tests/modules/parcels/create-duplicate-name.test.ts`

##### Scenario S-PCL-002 — Creating a template with a non-existent item is refused

**Given** an authenticated `ADMIN` user
**When** the user submits `POST /api/templates` with an `items` array whose first entry references an `itemId` that does not correspond to any item
**Then** the response is `404` with the message `Item with ID <itemId> not found`
**And** no template is created
**And** no audit row is written

**Traceability:** FR-PCL-007
**Tests:** `tests/modules/parcels/create-missing-item.test.ts`

##### Scenario S-PCL-003 — Creating a template with multiple items validates every item before creating

**Given** an authenticated `ADMIN` user
**And** item `I1` exists and item `I2` does not
**When** the user submits `POST /api/templates` with an `items` array containing entries for `I1` and `I2`
**Then** the response is `404` with the message `Item with ID <I2> not found`
**And** no template is created
**And** no template item line is created for `I1` either (the request is rejected before any write)

**Traceability:** FR-PCL-007
**Tests:** `tests/modules/parcels/create-missing-item-no-partial-write.test.ts`

---

#### US-PCL-004 — Admin, branch manager, or inventory manager updates a parcel template

**As an** `ADMIN`, `BRANCH_MANAGER`, or `INVENTORY_MANAGER` user
**I want** to update a parcel template's name, description, status, or items
**So that** the template reflects current needs

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN`, `BRANCH_MANAGER`, or `INVENTORY_MANAGER` user and an existing template id, when the user submits `PATCH /api/templates/{templateId}` with at least one field (`name`, `categoryId`, `description`, `status`, `items`), then the response is `200` with the updated template including its category summary and item lines.
- AC2: Given a successful update, when the response is returned, then an audit row with `action = UPDATE` and `entityType = PARCEL` is written in the same transaction, with `oldValues` containing the previous template record and `newValues` containing the updated template record.
- AC3: Given a `name` that already exists on another template, when the request is processed, then the response is `409` with the message `A parcel template with this name already exists` and no update is persisted.
- AC4: Given an `items` array where any `itemId` does not correspond to an existing item, when the request is processed, then the response is `404` with the message `Item with ID <itemId> not found` and no update is persisted.
- AC5: Given an `items` array that is empty, when the request is validated, then the response is `400` with a validation error on the `items` field.
- AC6: Given an `items` entry whose `quantity` is zero or negative, when the request is validated, then the response is `400` with a validation error on the `quantity` field.
- AC7: Given a payload that fails validation on any field (`name` shorter than 1 or longer than 150 characters, invalid `status` value, `description` longer than 5000 characters), when the request is validated, then the response is `400` with a validation error on the offending field.
- AC8: Given a `{templateId}` that does not correspond to any template, when the request is processed, then the response is `404` with the message `Parcel template not found`.
- AC9: Given a `{templateId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `templateId` parameter.
- AC10: Given a non-`ADMIN`, non-`BRANCH_MANAGER`, non-`INVENTORY_MANAGER` authenticated staff user, when the user submits `PATCH /api/templates/{templateId}`, then the response is `403`.
- AC11: Given a request without a valid access token, when the request is processed, then the response is `401`.
- AC12: Given a `categoryId` that does not correspond to a non-deleted category, when the request is processed, then the response is `404` with the message `Category not found` and no update is persisted.
- AC13: Given a `categoryId` that is not a positive integer string, when the request is validated, then the response is `400`.

**Traceability:** FR-PCL-009, FR-PCL-010, FR-PCL-011, FR-PCL-012
**Endpoints:** `PATCH /api/templates/{templateId}`
**Tests:** `tests/modules/parcels/update.test.ts`

##### Scenario S-PCL-004 — Updating a template to a duplicate name is refused

**Given** an authenticated `ADMIN` user
**And** parcel templates `T1` (name `"Ramadan Basket"`) and `T2` (name `"Winter Kit"`) exist
**When** the user submits `PATCH /api/templates/{T2}` with `name = "Ramadan Basket"`
**Then** the response is `409` with the message `A parcel template with this name already exists`
**And** `T2`'s `name` remains `"Winter Kit"`
**And** no audit row is written

**Traceability:** FR-PCL-011
**Tests:** `tests/modules/parcels/update-duplicate-name.test.ts`

##### Scenario S-PCL-005 — Updating a template's items replaces the previous item list atomically

**Given** an authenticated `ADMIN` user
**And** parcel template `T1` exists with items `[I1 × 5, I2 × 3]`
**When** the user submits `PATCH /api/templates/{T1}` with `items = [I1 × 7, I3 × 2]`
**Then** the response is `200`
**And** in a single database transaction `T1`'s item lines are replaced so that the template now has exactly the two entries `[I1 × 7, I3 × 2]`
**And** no other template's item lines are affected
**And** an audit row with `action = UPDATE` and `entityType = PARCEL` is written in the same transaction

**Traceability:** FR-PCL-009, FR-PCL-010, FR-PCL-012
**Tests:** `tests/modules/parcels/update-items-replace.test.ts`

---

#### US-PCL-005 — Admin archives a parcel template

**As an** `ADMIN` user
**I want** to archive a parcel template
**So that** it is no longer selectable for new inventory, projects, or donations, but is retained for audit

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and an existing template id, when the user submits `DELETE /api/templates/{templateId}`, then the response is `200` with no body (the archive handler returns `void`).
- AC2: Given a successful archive, when the response is returned, then the template's `status` is `ARCHIVED`.
- AC3: Given a successful archive, when the response is returned, then an audit row with `action = ARCHIVE` and `entityType = PARCEL` is written in the same transaction, with `oldValues` containing `{ status: <previous> }` and `newValues` containing `{ status: "ARCHIVED" }`.
- AC4: Given an already-archived template, when the `ADMIN` user submits `DELETE /api/templates/{templateId}`, then the response is `200`, the template's `status` remains `ARCHIVED`, and an audit row is written with `oldValues` and `newValues` both containing `{ status: "ARCHIVED" }`.
- AC5: Given a `{templateId}` that does not correspond to any template, when the request is processed, then the response is `404` with the message `Parcel template not found`.
- AC6: Given a `{templateId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `templateId` parameter.
- AC7: Given a non-`ADMIN` authenticated staff user, when the user submits `DELETE /api/templates/{templateId}`, then the response is `403`.
- AC8: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-PCL-013, FR-PCL-014, FR-PCL-015
**Endpoints:** `DELETE /api/templates/{templateId}`
**Tests:** `tests/modules/parcels/archive.test.ts`

##### Scenario S-PCL-006 — Archiving a template is idempotent

**Given** an authenticated `ADMIN` user
**And** parcel template `T1` whose `status = ACTIVE`
**When** the user submits `DELETE /api/templates/{T1}`
**Then** the response is `200`
**And** `T1`'s `status` becomes `ARCHIVED`
**And** an audit row with `action = ARCHIVE`, `oldValues = { status: "ACTIVE" }`, and `newValues = { status: "ARCHIVED" }` is written
**When** the user submits `DELETE /api/templates/{T1}` a second time
**Then** the response is `200`
**And** `T1`'s `status` remains `ARCHIVED`
**And** an audit row with `action = ARCHIVE`, `oldValues = { status: "ARCHIVED" }`, and `newValues = { status: "ARCHIVED" }` is written

**Traceability:** FR-PCL-014, FR-PCL-015
**Tests:** `tests/modules/parcels/archive-idempotent.test.ts`

---

## 3.5.2 Scenarios for complex flows (Given/When/Then)

| Scenario | Parent story | Summary |
|---|---|---|
| S-PCL-001 | US-PCL-003 | Creating a template with a duplicate name is refused |
| S-PCL-002 | US-PCL-003 | Creating a template with a non-existent item is refused |
| S-PCL-003 | US-PCL-003 | Creating a template with multiple items validates every item before creating |
| S-PCL-004 | US-PCL-004 | Updating a template to a duplicate name is refused |
| S-PCL-005 | US-PCL-004 | Updating a template's items replaces the previous item list atomically |
| S-PCL-006 | US-PCL-005 | Archiving a template is idempotent |

---

## 3.5.3 Traceability Table (FR-ID ↔ story ↔ endpoint ↔ test)

| FR-ID | Story | Endpoints | Tests |
|---|---|---|---|
| FR-PCL-001 | US-PCL-001 | `GET /api/templates` | `tests/modules/parcel/integration/parcel-list-get.integration.test.ts` |
| FR-PCL-002 | US-PCL-001 | `GET /api/templates` | `tests/modules/parcel/integration/parcel-list-get.integration.test.ts` |
| FR-PCL-003 | US-PCL-002 | `GET /api/templates/{templateId}` | `tests/modules/parcels/get.test.ts` |
| FR-PCL-004 | US-PCL-003 | `POST /api/templates` | `tests/modules/parcel/integration/parcel-create.integration.test.ts` |
| FR-PCL-005 | US-PCL-003 | `POST /api/templates` | `tests/modules/parcels/create.test.ts` |
| FR-PCL-006 | US-PCL-003 | `POST /api/templates` | `tests/modules/parcels/create.test.ts`, `tests/modules/parcels/create-duplicate-name.test.ts` |
| FR-PCL-007 | US-PCL-003 | `POST /api/templates` | `tests/modules/parcels/create.test.ts`, `tests/modules/parcels/create-missing-item.test.ts`, `tests/modules/parcels/create-missing-item-no-partial-write.test.ts` |
| FR-PCL-008 | US-PCL-003 | `POST /api/templates` | `tests/modules/parcels/create.test.ts` |
| FR-PCL-009 | US-PCL-004 | `PATCH /api/templates/{templateId}` | `tests/modules/parcels/update.test.ts` |
| FR-PCL-010 | US-PCL-004 | `PATCH /api/templates/{templateId}` | `tests/modules/parcels/update.test.ts`, `tests/modules/parcels/update-items-replace.test.ts` |
| FR-PCL-011 | US-PCL-004 | `PATCH /api/templates/{templateId}` | `tests/modules/parcels/update.test.ts`, `tests/modules/parcels/update-duplicate-name.test.ts` |
| FR-PCL-012 | US-PCL-004 | `PATCH /api/templates/{templateId}` | `tests/modules/parcels/update.test.ts`, `tests/modules/parcels/update-items-replace.test.ts` |
| FR-PCL-013 | US-PCL-005 | `DELETE /api/templates/{templateId}` | `tests/modules/parcels/archive.test.ts` |
| FR-PCL-014 | US-PCL-005 | `DELETE /api/templates/{templateId}` | `tests/modules/parcels/archive.test.ts`, `tests/modules/parcels/archive-idempotent.test.ts` |
| FR-PCL-015 | US-PCL-005 | `DELETE /api/templates/{templateId}` | `tests/modules/parcels/archive.test.ts`, `tests/modules/parcels/archive-idempotent.test.ts` |
| FR-PCL-016 | US-PCL-001 | `GET /api/templates` | `tests/modules/parcels/list.test.ts` |
| FR-PCL-017 | US-PCL-002 | `GET /api/templates/{templateId}` | `tests/modules/parcels/get.test.ts` |
| FR-PCL-018 | US-PCL-003 | `POST /api/templates` | `tests/modules/parcel/integration/parcel-create.integration.test.ts` |

---

## 3.5.4 Functional Requirements (reference list)

| FR-ID | Requirement |
|---|---|
| FR-PCL-001 | The system shall list parcel templates with pagination (`page` default 1, `limit` default 20, maximum 100) to any authenticated staff user, with `search`, `status`, and `categoryId` filters. |
| FR-PCL-002 | The system shall validate `categoryId` as a positive integer string, `search` as 1–150 characters, and `status` as a `ParcelTemplateStatus` enum value, and shall reject the `limit` above 100. |
| FR-PCL-003 | The system shall return a single parcel template by id to any authenticated staff user, including its category summary and item lines, or `404` with the message `Parcel template not found` when no such template exists. |
| FR-PCL-004 | The system shall require a positive integer string `categoryId` on template creation, verify that it references a non-deleted category, return `404` with `Category not found` if it does not, and write an audit row with `action = CREATE` and `entityType = PARCEL` in the same transaction. |
| FR-PCL-005 | The system shall set `created_by_id` on a new parcel template to the acting user's id and shall default `status` to `DRAFT` when no `status` is supplied. |
| FR-PCL-006 | The system shall reject parcel template creation when a template with the same `name` already exists, returning `409` with the message `A parcel template with this name already exists`. |
| FR-PCL-007 | The system shall validate that every `itemId` in a parcel template's `items` array corresponds to an existing item before creating or updating the template, returning `404` with the message `Item with ID <itemId> not found` when any item is missing. |
| FR-PCL-008 | The system shall validate the parcel template payload (`categoryId` as a positive integer string, `name` 1–150 characters, `description` up to 5000 characters, `status` as a `ParcelTemplateStatus` enum value, `items` as a non-empty array of `{ itemId: positive integer string, quantity: positive number }`). |
| FR-PCL-009 | The system shall allow `ADMIN`, `BRANCH_MANAGER`, and `INVENTORY_MANAGER` to update a parcel template's `categoryId` after verifying that it references a non-deleted category, return `404` with `Category not found` for a missing category, and write an audit row with `action = UPDATE` and `entityType = PARCEL`, with `oldValues` and `newValues`. |
| FR-PCL-010 | The system shall replace a parcel template's item lines atomically when `items` is supplied in an update, applying the delete-and-recreate within the update transaction. |
| FR-PCL-011 | The system shall reject a parcel template update when the new `name` already belongs to another template, returning `409`. |
| FR-PCL-012 | The system shall validate every `itemId` in an `items` array supplied in a parcel template update before applying any change, returning `404` with the message `Item with ID <itemId> not found` when any item is missing. |
| FR-PCL-013 | The system shall allow only `ADMIN` to archive a parcel template, setting `status = ARCHIVED` and writing an audit row with `action = ARCHIVE` and `entityType = PARCEL`, with `oldValues` and `newValues` containing `{ status }`. |
| FR-PCL-014 | The system shall treat parcel template archive as idempotent: archiving an already-archived template succeeds, leaves `status = ARCHIVED`, and writes an audit row with matching `oldValues` and `newValues`. |
| FR-PCL-015 | The system shall return `404` with the message `Parcel template not found` when the archive target id does not correspond to any template. |
| FR-PCL-016 | The system shall accept only positive integer strings for the `{templateId}` path parameter and shall return `400` for any other value. |
| FR-PCL-017 | The system shall treat parcel templates as soft-lifecycle records: archiving does not delete the row, and archived templates remain visible in `GET /api/templates` and `GET /api/templates/{templateId}`. |
| FR-PCL-018 | The system shall reject `POST /api/templates` when the caller is not `ADMIN`, `BRANCH_MANAGER`, or `INVENTORY_MANAGER`, returning `403`. |

---

## 3.5.5 Known gaps and notes

- **`status` on creation:** the `createTemplateSchema` accepts an optional `status` field. The service's `createData` object does **not** copy `data.status` into the create payload, so the database default (`DRAFT`) always applies on creation regardless of what the caller sends. The story US-PCL-003 AC2 states the default is `DRAFT` when no `status` is provided; if the caller sends `status = ACTIVE` on create, the current implementation still creates the template as `DRAFT`. This is a mismatch between the schema and the service. Either the service should forward `data.status` on create, or the schema should drop the optional `status` field on `createTemplateSchema`. The story documents the current behaviour (default `DRAFT` on create) and the gap should be raised as an issue. The FR set does not include a requirement that creation honours the supplied `status`, because the current implementation does not.
- **`archive` response body:** the API specification lists `DELETE /api/templates/{templateId}` with handler `templateController.archive`. The service returns `void`. The story US-PCL-005 AC1 states the response is `200` with no body. If the controller returns `204 No Content` or a JSON acknowledgement instead, the story should be updated once the controller contract is confirmed.
- **Archived templates are still visible:** `GET /api/templates` does not filter out `ARCHIVED` templates by default. Clients that want only active templates must pass `status=ACTIVE`. This is captured in FR-PCL-017 and reflected in US-PCL-001 AC3.
- **`items` array duplication:** the schema does not enforce that `itemId` values in an `items` array are unique. A payload such as `[{ itemId: "1", quantity: 1 }, { itemId: "1", quantity: 2 }]` passes schema validation. The database schema uses `parcel_items` with a composite primary key `(parcel_template_id, item_id)`, so duplicate `itemId` values in the same payload will cause a database-level constraint error rather than a clean `400`. If uniqueness is desired, the schema should add a `.refine` check on the `items` array; the story set does not add an acceptance criterion for this because the current implementation surfaces it as a database error. This is a candidate for a follow-up story.
- **`quantity` precision:** the schema uses `z.number().positive()` while the database column is `Decimal(12, 3)`. Values with more than three decimal places will be rounded by the database. The stories do not add a precision acceptance criterion; if precision is part of the contract, the schema should add a `.multipleOf(0.001)` or equivalent check.
- **No soft delete / hard delete for templates:** the API specification does not expose a delete endpoint other than `DELETE /api/templates/{templateId}` which is an archive handler. Templates cannot be physically deleted through the API. This is captured in FR-PCL-013 and FR-PCL-017.

---

## Change log

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-14 | — | Initial parcels module functional requirements. Five stories, six scenarios, eighteen FRs covering parcel template listing, reading, creating, updating, and archiving, with item validation and uniqueness rules. |