# Catalog — Functional Requirements

**Module:** `src/modules/catalog/`
**Submodules:** `categories`, `items`
**Endpoints covered:** 11 (see `docs/API-specification.md`)
**Authorization reference:** `docs/authorization.md` §4.5
**Stories:** 13 · **Scenarios:** 8 · **FRs:** 31

---

## 3.4.1 User Stories (with acceptance criteria)

### Categories (`/api/categories`)

#### US-CAT-001 — Admin or inventory manager lists categories

**As an** `ADMIN` or `INVENTORY_MANAGER` user
**I want** to list categories with pagination
**So that** I can browse the catalog hierarchy

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user, when the user submits `GET /api/categories` with no query parameters, then the response is `200` with `data` containing up to 20 categories and `meta` containing `{ page: 1, limit: 20, total, totalPages }`.
- AC2: Given a `page` and `limit` in the query, when the user submits `GET /api/categories?page=2&limit=10`, then `data` contains the second page of up to 10 categories and `meta.page` is `2` and `meta.limit` is `10`.
- AC3: Given a `limit` greater than 100, when the request is validated, then the response is `400` with a validation error on the `limit` field.
- AC4: Given a `page` or `limit` that is not a positive integer, when the request is validated, then the response is `400` with a validation error on the offending field.
- AC5: Given an authenticated `INVENTORY_MANAGER` user, when the user submits `GET /api/categories`, then the response is `200` with the same shape as the `ADMIN` response.
- AC6: Given a non-`ADMIN`, non-`INVENTORY_MANAGER` authenticated staff user, when the user submits `GET /api/categories`, then the response is `403`.
- AC7: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-CAT-001, FR-CAT-002
**Endpoints:** `GET /api/categories`
**Tests:** `tests/modules/catalog/categories/list.test.ts`

---

#### US-CAT-002 — Admin or inventory manager reads a single category

**As an** `ADMIN` or `INVENTORY_MANAGER` user
**I want** to read a single category
**So that** I can view the category's details

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `INVENTORY_MANAGER` user and an existing category id, when the user submits `GET /api/categories/{categoryId}`, then the response is `200` with the category record.
- AC2: Given a `{categoryId}` that does not correspond to any non-deleted category, when the request is processed, then the response is `404` with the message `Category not found`.
- AC3: Given a `{categoryId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `id` parameter.
- AC4: Given a non-`ADMIN`, non-`INVENTORY_MANAGER` authenticated staff user, when the user submits `GET /api/categories/{categoryId}`, then the response is `403`.
- AC5: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-CAT-003
**Endpoints:** `GET /api/categories/{categoryId}`
**Tests:** `tests/modules/catalog/categories/get.test.ts`

---

#### US-CAT-003 — Admin, branch manager, or inventory manager creates a category

**As an** `ADMIN`, `BRANCH_MANAGER`, or `INVENTORY_MANAGER` user
**I want** to create a category
**So that** items can be grouped under it

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN`, `BRANCH_MANAGER`, or `INVENTORY_MANAGER` user and a valid payload (`name`, optional `description`), when the user submits `POST /api/categories`, then the response is `201` with the created category.
- AC2: Given a successful creation, when the response is returned, then an audit row with `action = CREATE` and `entityType = CATEGORY` is written in the same transaction.
- AC3: Given a `name` that already exists on another category, when the request is processed, then the response is `409` with the message `A category with this name already exists` and no category is created.
- AC4: Given a `name` that is not one of the `CategoryType` enum values (`FOOD`, `CLOTHING`, `CLEANING`, `BLANKETS`, `SHELTER`, `SCHOOL`, `ELECTRONICS`, `MEDICAL`, `HOUSING_APPLIANCE`), when the request is validated, then the response is `400` with a validation error on the `name` field.
- AC5: Given a `description` longer than 5000 characters, when the request is validated, then the response is `400` with a validation error on the `description` field.
- AC6: Given a non-`ADMIN`, non-`BRANCH_MANAGER`, non-`INVENTORY_MANAGER` authenticated staff user, when the user submits `POST /api/categories`, then the response is `403`.
- AC7: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-CAT-004, FR-CAT-005, FR-CAT-006
**Endpoints:** `POST /api/categories`
**Tests:** `tests/modules/catalog/categories/create.test.ts`

##### Scenario S-CAT-001 — Creating a duplicate category name is refused

**Given** an authenticated `ADMIN` user
**And** a category already exists with `name = FOOD`
**When** the user submits `POST /api/categories` with `name = FOOD` and an otherwise valid payload
**Then** the response is `409` with the message `A category with this name already exists`
**And** no category is created
**And** no audit row is written

**Traceability:** FR-CAT-006
**Tests:** `tests/modules/catalog/categories/create-duplicate-name.test.ts`

---

#### US-CAT-004 — Admin, branch manager, or inventory manager updates a category

**As an** `ADMIN`, `BRANCH_MANAGER`, or `INVENTORY_MANAGER` user
**I want** to update a category's description
**So that** the catalog metadata stays accurate

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN`, `BRANCH_MANAGER`, or `INVENTORY_MANAGER` user and an existing category id, when the user submits `PATCH /api/categories/{categoryId}` with at least one field (`name`, `description`), then the response is `200` with the updated category.
- AC2: Given a successful update, when the response is returned, then an audit row with `action = UPDATE` and `entityType = CATEGORY` is written in the same transaction, with `oldValues` containing the previous category record and `newValues` containing the updated category record.
- AC3: Given a `name` that already exists on another category, when the request is processed, then the response is `409` with the message `A category with this name already exists` and no update is persisted.
- AC4: Given a `name` that is not one of the `CategoryType` enum values, when the request is validated, then the response is `400` with a validation error on the `name` field.
- AC5: Given a `description` longer than 5000 characters, when the request is validated, then the response is `400` with a validation error on the `description` field.
- AC6: Given a `{categoryId}` that does not correspond to any non-deleted category, when the request is processed, then the response is `404` with the message `Category not found`.
- AC7: Given a `{categoryId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `id` parameter.
- AC8: Given a non-`ADMIN`, non-`BRANCH_MANAGER`, non-`INVENTORY_MANAGER` authenticated staff user, when the user submits `PATCH /api/categories/{categoryId}`, then the response is `403`.
- AC9: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-CAT-007, FR-CAT-008
**Endpoints:** `PATCH /api/categories/{categoryId}`
**Tests:** `tests/modules/catalog/categories/update.test.ts`

---

#### US-CAT-005 — Admin soft-deletes an empty category

**As an** `ADMIN` user
**I want** to soft-delete a category that has no items
**So that** the category is excluded from active lists but retained for audit

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and a category with no items, when the user submits `DELETE /api/categories/{categoryId}`, then the response is `200` with the category record and `deletedAt` set to the current timestamp.
- AC2: Given a successful soft delete, when the response is returned, then an audit row with `action = DELETE`, `entityType = CATEGORY`, and `newValues` containing `{ deletedAt }` is written in the same transaction.
- AC3: Given a category that still has items, when the `ADMIN` user submits `DELETE /api/categories/{categoryId}`, then the response is `400` with the message `Cannot delete a category that still has items. Move or delete its items first.` and no soft delete is performed.
- AC4: Given a soft-deleted category, when any `ADMIN` or `INVENTORY_MANAGER` user submits `GET /api/categories`, then the soft-deleted category does not appear in `data`.
- AC5: Given a soft-deleted category, when the `ADMIN` user submits `GET /api/categories/{categoryId}`, then the response is `404` with the message `Category not found`.
- AC6: Given a `{categoryId}` that does not correspond to any non-deleted category, when the request is processed, then the response is `404` with the message `Category not found`.
- AC7: Given a non-`ADMIN` authenticated staff user, when the user submits `DELETE /api/categories/{categoryId}`, then the response is `403`.
- AC8: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-CAT-009, FR-CAT-010
**Endpoints:** `DELETE /api/categories/{categoryId}`
**Tests:** `tests/modules/catalog/categories/soft-delete.test.ts`

##### Scenario S-CAT-002 — Deleting a category that still has items is refused

**Given** an authenticated `ADMIN` user
**And** a category with at least one non-deleted item
**When** the user submits `DELETE /api/categories/{categoryId}`
**Then** the response is `400` with the message `Cannot delete a category that still has items. Move or delete its items first.`
**And** the category's `deletedAt` remains `NULL`
**And** no audit row is written

**Traceability:** FR-CAT-010
**Tests:** `tests/modules/catalog/categories/delete-with-items.test.ts`

---

### Items (`/api/items`)

#### US-CAT-006 — Admin or inventory manager lists items with filters

**As an** `ADMIN` or `INVENTORY_MANAGER` user
**I want** to list items with category, search, and soft-delete filters
**So that** I can browse the catalog

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user, when the user submits `GET /api/items` with no query parameters, then the response is `200` with `data` containing up to 20 non-deleted items and `meta` containing `{ page: 1, limit: 20, total, totalPages }`.
- AC2: Given the `categoryId` query parameter, when the user submits `GET /api/items?categoryId=1`, then `data` contains only items in that category and `meta.total` reflects the filtered count.
- AC3: Given a `categoryId` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `categoryId` field.
- AC4: Given the `search` query parameter, when the user submits `GET /api/items?search=rice`, then `data` contains only items whose searchable fields match `rice`.
- AC5: Given the `includeDeleted` query parameter omitted or `false`, when the user submits `GET /api/items`, then `data` excludes items whose `deletedAt` is not `NULL`.
- AC6: Given the `includeDeleted` query parameter set to `true`, when the user submits `GET /api/items?includeDeleted=true`, then `data` includes soft-deleted items.
- AC7: Given the `includeDeleted` query parameter set to a value other than `true` or `false`, when the request is validated, then the response is `400` with a validation error on the `includeDeleted` field.
- AC8: Given a `page` and `limit` in the query, when the user submits `GET /api/items?page=2&limit=10`, then `data` contains the second page of up to 10 items and `meta.page` is `2`.
- AC9: Given a `limit` greater than 100, when the request is validated, then the response is `400` with a validation error on the `limit` field.
- AC10: Given an authenticated `INVENTORY_MANAGER` user, when the user submits `GET /api/items`, then the response is `200` with the same shape as the `ADMIN` response.
- AC11: Given a non-`ADMIN`, non-`INVENTORY_MANAGER` authenticated staff user, when the user submits `GET /api/items`, then the response is `403`.
- AC12: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-CAT-011, FR-CAT-012, FR-CAT-013
**Endpoints:** `GET /api/items`
**Tests:** `tests/modules/catalog/items/list.test.ts`

##### Scenario S-CAT-003 — includeDeleted defaults to false and excludes soft-deleted items

**Given** an authenticated `ADMIN` user
**And** items `I1` (active) and `I2` (soft-deleted) exist
**When** the user submits `GET /api/items` with no `includeDeleted` parameter
**Then** the response is `200`
**And** `data` contains `I1` and does not contain `I2`
**And** `meta.total` reflects only the active items

**Traceability:** FR-CAT-012
**Tests:** `tests/modules/catalog/items/list-include-deleted-default.test.ts`

##### Scenario S-CAT-004 — includeDeleted=true returns soft-deleted items alongside active ones

**Given** an authenticated `ADMIN` user
**And** items `I1` (active) and `I2` (soft-deleted) exist
**When** the user submits `GET /api/items?includeDeleted=true`
**Then** the response is `200`
**And** `data` contains both `I1` and `I2`
**And** `meta.total` reflects both

**Traceability:** FR-CAT-012
**Tests:** `tests/modules/catalog/items/list-include-deleted-true.test.ts`

---

#### US-CAT-007 — Admin or inventory manager reads a single item

**As an** `ADMIN` or `INVENTORY_MANAGER` user
**I want** to read a single item
**So that** I can view its details

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `INVENTORY_MANAGER` user and an existing non-deleted item id, when the user submits `GET /api/items/{itemId}`, then the response is `200` with the item record.
- AC2: Given a `{itemId}` that does not correspond to any non-deleted item, when the request is processed, then the response is `404` with the message `Item not found`.
- AC3: Given a `{itemId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `id` parameter.
- AC4: Given a non-`ADMIN`, non-`INVENTORY_MANAGER` authenticated staff user, when the user submits `GET /api/items/{itemId}`, then the response is `403`.
- AC5: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-CAT-014
**Endpoints:** `GET /api/items/{itemId}`
**Tests:** `tests/modules/catalog/items/get.test.ts`

---

#### US-CAT-008 — Admin, branch manager, or inventory manager creates an item

**As an** `ADMIN`, `BRANCH_MANAGER`, or `INVENTORY_MANAGER` user
**I want** to create an item in a category
**So that** it can be stocked, packed, and distributed

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN`, `BRANCH_MANAGER`, or `INVENTORY_MANAGER` user and a valid payload (`categoryId`, `name`, `unit`, optional `description`), when the user submits `POST /api/items`, then the response is `201` with the created item.
- AC2: Given a successful creation, when the response is returned, then an audit row with `action = CREATE` and `entityType = ITEM` is written in the same transaction.
- AC3: Given a `categoryId` that does not correspond to any non-deleted category, when the request is processed, then the response is `404` with the message `Category not found`.
- AC4: Given a `categoryId` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `categoryId` field.
- AC5: Given a `name` that already exists in the same category, when the request is processed, then the response is `409` with the message `An item with this name already exists in this category` and no item is created.
- AC6: Given a `name` shorter than 1 character or longer than 150 characters, when the request is validated, then the response is `400` with a validation error on the `name` field.
- AC7: Given a `unit` that is not one of the `Unit` enum values (`PIECE`, `KILOGRAM`, `GRAM`, `LITER`, `MILLILITER`, `BOX`, `PACKAGE`, `SET`, `PAIR`, `METER`, `ROLL`, `CARTON`, `BAG`), when the request is validated, then the response is `400` with a validation error on the `unit` field.
- AC8: Given a `description` longer than 5000 characters, when the request is validated, then the response is `400` with a validation error on the `description` field.
- AC9: Given a non-`ADMIN`, non-`BRANCH_MANAGER`, non-`INVENTORY_MANAGER` authenticated staff user, when the user submits `POST /api/items`, then the response is `403`.
- AC10: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-CAT-015, FR-CAT-016, FR-CAT-017
**Endpoints:** `POST /api/items`
**Tests:** `tests/modules/catalog/items/create.test.ts`

##### Scenario S-CAT-005 — Creating an item in a non-existent category is refused

**Given** an authenticated `ADMIN` user
**When** the user submits `POST /api/items` with a `categoryId` that does not correspond to any non-deleted category and an otherwise valid payload
**Then** the response is `404` with the message `Category not found`
**And** no item is created
**And** no audit row is written

**Traceability:** FR-CAT-016
**Tests:** `tests/modules/catalog/items/create-missing-category.test.ts`

##### Scenario S-CAT-006 — Creating an item with a duplicate name in the same category is refused

**Given** an authenticated `ADMIN` user
**And** an item already exists in category `C1` with name `Rice`
**When** the user submits `POST /api/items` with `categoryId = C1` and `name = "Rice"`
**Then** the response is `409` with the message `An item with this name already exists in this category`
**And** no item is created
**And** no audit row is written

**Traceability:** FR-CAT-017
**Tests:** `tests/modules/catalog/items/create-duplicate-name.test.ts`

---

#### US-CAT-009 — Admin, branch manager, or inventory manager updates an item

**As an** `ADMIN`, `BRANCH_MANAGER`, or `INVENTORY_MANAGER` user
**I want** to update an item's name, unit, description, or category
**So that** catalog metadata stays accurate

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN`, `BRANCH_MANAGER`, or `INVENTORY_MANAGER` user and an existing non-deleted item id, when the user submits `PATCH /api/items/{itemId}` with at least one field (`categoryId`, `name`, `unit`, `description`), then the response is `200` with the updated item.
- AC2: Given a successful update, when the response is returned, then an audit row with `action = UPDATE` and `entityType = ITEM` is written in the same transaction, with `oldValues` containing the previous item record and `newValues` containing the updated item record.
- AC3: Given a `categoryId` that does not correspond to any non-deleted category, when the request is processed, then the response is `404` with the message `Category not found`.
- AC4: Given a `name` that already exists in the target category on a different item, when the request is processed, then the response is `409` with the message `An item with this name already exists in this category` and no update is persisted.
- AC5: Given a `categoryId` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `categoryId` field.
- AC6: Given a payload that fails validation on any field (`name` shorter than 1 or longer than 150 characters, invalid `unit`, `description` longer than 5000 characters), when the request is validated, then the response is `400` with a validation error on the offending field.
- AC7: Given a `{itemId}` that does not correspond to any non-deleted item, when the request is processed, then the response is `404` with the message `Item not found`.
- AC8: Given a `{itemId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `id` parameter.
- AC9: Given a non-`ADMIN`, non-`BRANCH_MANAGER`, non-`INVENTORY_MANAGER` authenticated staff user, when the user submits `PATCH /api/items/{itemId}`, then the response is `403`.
- AC10: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-CAT-018, FR-CAT-019, FR-CAT-020
**Endpoints:** `PATCH /api/items/{itemId}`
**Tests:** `tests/modules/catalog/items/update.test.ts`

##### Scenario S-CAT-007 — Updating an item to a name that already exists in the target category is refused

**Given** an authenticated `ADMIN` user
**And** item `I1` exists in category `C1` with name `Rice`
**And** item `I2` exists in category `C1` with name `Flour`
**When** the user submits `PATCH /api/items/{I2}` with `name = "Rice"`
**Then** the response is `409` with the message `An item with this name already exists in this category`
**And** `I2`'s `name` remains `Flour`
**And** no audit row is written

**Traceability:** FR-CAT-020
**Tests:** `tests/modules/catalog/items/update-duplicate-name.test.ts`

---

#### US-CAT-010 — Admin soft-deletes an item

**As an** `ADMIN` user
**I want** to soft-delete an item
**So that** the item is excluded from active lists but retained for audit

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and an existing non-deleted item id, when the user submits `DELETE /api/items/{itemId}`, then the response is `200` with the item record and `deletedAt` set to the current timestamp.
- AC2: Given a successful soft delete, when the response is returned, then an audit row with `action = DELETE`, `entityType = ITEM`, `oldValues` containing the previous `deletedAt`, and `newValues` containing the new `deletedAt` is written in the same transaction.
- AC3: Given a soft-deleted item, when any `ADMIN` or `INVENTORY_MANAGER` user submits `GET /api/items` with `includeDeleted` omitted or `false`, then the soft-deleted item does not appear in `data`.
- AC4: Given a soft-deleted item, when any `ADMIN` or `INVENTORY_MANAGER` user submits `GET /api/items?includeDeleted=true`, then the soft-deleted item appears in `data`.
- AC5: Given a soft-deleted item, when the `ADMIN` user submits `GET /api/items/{itemId}`, then the response is `404` with the message `Item not found`.
- AC6: Given a `{itemId}` that does not correspond to any non-deleted item, when the request is processed, then the response is `404` with the message `Item not found`.
- AC7: Given a non-`ADMIN` authenticated staff user, when the user submits `DELETE /api/items/{itemId}`, then the response is `403`.
- AC8: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-CAT-021, FR-CAT-022
**Endpoints:** `DELETE /api/items/{itemId}`
**Tests:** `tests/modules/catalog/items/soft-delete.test.ts`

---

#### US-CAT-011 — Admin restores a soft-deleted item

**As an** `ADMIN` user
**I want** to restore a soft-deleted item
**So that** it can be used again in inventory, parcels, and donations

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and a soft-deleted item, when the user submits `PATCH /api/items/{itemId}/restore`, then the response is `200` with the item record and `deletedAt = null`.
- AC2: Given a successful restore, when the response is returned, then an audit row with `action = UPDATE`, `entityType = ITEM`, `oldValues` containing the previous `deletedAt`, and `newValues` containing `{ deletedAt: null }` is written in the same transaction.
- AC3: Given a soft-deleted item whose `(categoryId, name)` pair now matches another active item, when the `ADMIN` user submits `PATCH /api/items/{itemId}/restore`, then the response is `409` with the message `An active item with this name already exists in this category` and no restore is performed.
- AC4: Given an item that is already active (`deletedAt = null`), when the `ADMIN` user submits `PATCH /api/items/{itemId}/restore`, then the response is `200` with the item unchanged and an audit row written.
- AC5: Given a `{itemId}` that does not correspond to any item, when the request is processed, then the response is `404` with the message `Item not found`.
- AC6: Given a non-`ADMIN` authenticated staff user, when the user submits `PATCH /api/items/{itemId}/restore`, then the response is `403`.
- AC7: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-CAT-023, FR-CAT-024
**Endpoints:** `PATCH /api/items/{itemId}/restore`
**Tests:** `tests/modules/catalog/items/restore.test.ts`

##### Scenario S-CAT-008 — Restoring an item that would conflict with an active item is refused

**Given** an authenticated `ADMIN` user
**And** item `I1` is soft-deleted with `(categoryId = C1, name = "Rice")`
**And** item `I2` is active with `(categoryId = C1, name = "Rice")`
**When** the user submits `PATCH /api/items/{I1}/restore`
**Then** the response is `409` with the message `An active item with this name already exists in this category`
**And** `I1`'s `deletedAt` remains non-null
**And** no audit row is written

**Traceability:** FR-CAT-024
**Tests:** `tests/modules/catalog/items/restore-conflict.test.ts`

---

## 3.4.2 Scenarios for complex flows (Given/When/Then)

| Scenario | Parent story | Summary |
|---|---|---|
| S-CAT-001 | US-CAT-003 | Creating a duplicate category name is refused |
| S-CAT-002 | US-CAT-005 | Deleting a category that still has items is refused |
| S-CAT-003 | US-CAT-006 | `includeDeleted` defaults to `false` and excludes soft-deleted items |
| S-CAT-004 | US-CAT-006 | `includeDeleted=true` returns soft-deleted items alongside active ones |
| S-CAT-005 | US-CAT-008 | Creating an item in a non-existent category is refused |
| S-CAT-006 | US-CAT-008 | Creating an item with a duplicate name in the same category is refused |
| S-CAT-007 | US-CAT-009 | Updating an item to a name that already exists in the target category is refused |
| S-CAT-008 | US-CAT-011 | Restoring an item that would conflict with an active item is refused |

---

## 3.4.3 Traceability Table (FR-ID ↔ story ↔ endpoint ↔ test)

| FR-ID | Story | Endpoints | Tests |
|---|---|---|---|
| FR-CAT-001 | US-CAT-001 | `GET /api/categories` | `tests/modules/catalog/categories/list.test.ts` |
| FR-CAT-002 | US-CAT-001 | `GET /api/categories` | `tests/modules/catalog/categories/list.test.ts` |
| FR-CAT-003 | US-CAT-002 | `GET /api/categories/{categoryId}` | `tests/modules/catalog/categories/get.test.ts` |
| FR-CAT-004 | US-CAT-003 | `POST /api/categories` | `tests/modules/catalog/categories/create.test.ts` |
| FR-CAT-005 | US-CAT-003 | `POST /api/categories` | `tests/modules/catalog/categories/create.test.ts` |
| FR-CAT-006 | US-CAT-003 | `POST /api/categories` | `tests/modules/catalog/categories/create.test.ts`, `tests/modules/catalog/categories/create-duplicate-name.test.ts` |
| FR-CAT-007 | US-CAT-004 | `PATCH /api/categories/{categoryId}` | `tests/modules/catalog/categories/update.test.ts` |
| FR-CAT-008 | US-CAT-004 | `PATCH /api/categories/{categoryId}` | `tests/modules/catalog/categories/update.test.ts` |
| FR-CAT-009 | US-CAT-005 | `DELETE /api/categories/{categoryId}` | `tests/modules/catalog/categories/soft-delete.test.ts` |
| FR-CAT-010 | US-CAT-005 | `DELETE /api/categories/{categoryId}` | `tests/modules/catalog/categories/soft-delete.test.ts`, `tests/modules/catalog/categories/delete-with-items.test.ts` |
| FR-CAT-011 | US-CAT-006 | `GET /api/items` | `tests/modules/catalog/items/list.test.ts` |
| FR-CAT-012 | US-CAT-006 | `GET /api/items` | `tests/modules/catalog/items/list.test.ts`, `tests/modules/catalog/items/list-include-deleted-default.test.ts`, `tests/modules/catalog/items/list-include-deleted-true.test.ts` |
| FR-CAT-013 | US-CAT-006 | `GET /api/items` | `tests/modules/catalog/items/list.test.ts` |
| FR-CAT-014 | US-CAT-007 | `GET /api/items/{itemId}` | `tests/modules/catalog/items/get.test.ts` |
| FR-CAT-015 | US-CAT-008 | `POST /api/items` | `tests/modules/catalog/items/create.test.ts` |
| FR-CAT-016 | US-CAT-008 | `POST /api/items` | `tests/modules/catalog/items/create.test.ts`, `tests/modules/catalog/items/create-missing-category.test.ts` |
| FR-CAT-017 | US-CAT-008 | `POST /api/items` | `tests/modules/catalog/items/create.test.ts`, `tests/modules/catalog/items/create-duplicate-name.test.ts` |
| FR-CAT-018 | US-CAT-009 | `PATCH /api/items/{itemId}` | `tests/modules/catalog/items/update.test.ts` |
| FR-CAT-019 | US-CAT-009 | `PATCH /api/items/{itemId}` | `tests/modules/catalog/items/update.test.ts` |
| FR-CAT-020 | US-CAT-009 | `PATCH /api/items/{itemId}` | `tests/modules/catalog/items/update.test.ts`, `tests/modules/catalog/items/update-duplicate-name.test.ts` |
| FR-CAT-021 | US-CAT-010 | `DELETE /api/items/{itemId}` | `tests/modules/catalog/items/soft-delete.test.ts` |
| FR-CAT-022 | US-CAT-010 | `DELETE /api/items/{itemId}` | `tests/modules/catalog/items/soft-delete.test.ts` |
| FR-CAT-023 | US-CAT-011 | `PATCH /api/items/{itemId}/restore` | `tests/modules/catalog/items/restore.test.ts` |
| FR-CAT-024 | US-CAT-011 | `PATCH /api/items/{itemId}/restore` | `tests/modules/catalog/items/restore.test.ts`, `tests/modules/catalog/items/restore-conflict.test.ts` |

---

## 3.4.4 Functional Requirements (reference list)

| FR-ID | Requirement |
|---|---|
| FR-CAT-001 | The system shall list categories with pagination (`page` default 1, `limit` default 20, maximum 100) to `ADMIN` and `INVENTORY_MANAGER` only. |
| FR-CAT-002 | The system shall reject `page` or `limit` values that are not positive integers with a validation error. |
| FR-CAT-003 | The system shall return a single non-deleted category by id to `ADMIN` and `INVENTORY_MANAGER`, or `404` when no such category exists. |
| FR-CAT-004 | The system shall allow `ADMIN`, `BRANCH_MANAGER`, and `INVENTORY_MANAGER` to create a category and shall write an audit row with `action = CREATE` and `entityType = CATEGORY` in the same transaction. |
| FR-CAT-005 | The system shall validate the category payload (`name` must be one of the `CategoryType` enum values, `description` up to 5000 characters). |
| FR-CAT-006 | The system shall reject category creation when a category with the same `name` already exists, returning `409` with the message `A category with this name already exists`. |
| FR-CAT-007 | The system shall allow `ADMIN`, `BRANCH_MANAGER`, and `INVENTORY_MANAGER` to update a category and shall write an audit row with `action = UPDATE` and `entityType = CATEGORY`, with `oldValues` and `newValues`. |
| FR-CAT-008 | The system shall reject a category update when the new `name` already belongs to another category, returning `409`. |
| FR-CAT-009 | The system shall allow only `ADMIN` to soft-delete a category, setting `deleted_at` and writing an audit row with `action = DELETE` and `entityType = CATEGORY`. |
| FR-CAT-010 | The system shall reject category soft-delete when the category still has items, returning `400` with the message `Cannot delete a category that still has items. Move or delete its items first.`. |
| FR-CAT-011 | The system shall list items with pagination (`page` default 1, `limit` default 20, maximum 100) to `ADMIN` and `INVENTORY_MANAGER` only, with `categoryId` and `search` filters. |
| FR-CAT-012 | The system shall exclude soft-deleted items from the item list by default (`includeDeleted = false`) and include them when `includeDeleted=true`. |
| FR-CAT-013 | The system shall validate the `categoryId` filter as a positive integer string and the `includeDeleted` filter as `true` or `false`. |
| FR-CAT-014 | The system shall return a single non-deleted item by id to `ADMIN` and `INVENTORY_MANAGER`, or `404` when no such item exists. |
| FR-CAT-015 | The system shall allow `ADMIN`, `BRANCH_MANAGER`, and `INVENTORY_MANAGER` to create an item and shall write an audit row with `action = CREATE` and `entityType = ITEM` in the same transaction. |
| FR-CAT-016 | The system shall reject item creation when the `categoryId` does not correspond to any non-deleted category, returning `404` with the message `Category not found`. |
| FR-CAT-017 | The system shall reject item creation when an item with the same `name` already exists in the target category, returning `409` with the message `An item with this name already exists in this category`. |
| FR-CAT-018 | The system shall allow `ADMIN`, `BRANCH_MANAGER`, and `INVENTORY_MANAGER` to update an item and shall write an audit row with `action = UPDATE` and `entityType = ITEM`, with `oldValues` and `newValues`. |
| FR-CAT-019 | The system shall validate the item update payload (`categoryId` as a positive integer string, `name` 1–150 characters, valid `unit` enum value, `description` up to 5000 characters) and reject any invalid field. |
| FR-CAT-020 | The system shall reject an item update when the new `name` already belongs to another item in the target category, returning `409`. |
| FR-CAT-021 | The system shall allow only `ADMIN` to soft-delete an item, setting `deleted_at` and writing an audit row with `action = DELETE` and `entityType = ITEM`, with `oldValues` and `newValues`. |
| FR-CAT-022 | The system shall exclude soft-deleted items from `GET /api/items/{itemId}` and from `GET /api/items` when `includeDeleted` is omitted or `false`. |
| FR-CAT-023 | The system shall allow only `ADMIN` to restore a soft-deleted item, setting `deleted_at = null` and writing an audit row with `action = UPDATE` and `entityType = ITEM`, with `oldValues` containing the previous `deletedAt` and `newValues` containing `{ deletedAt: null }`. |
| FR-CAT-024 | The system shall reject an item restore when another active item with the same `(categoryId, name)` already exists, returning `409` with the message `An active item with this name already exists in this category`. |

---

## 3.4.5 Known gaps and notes

- **Empty update payload:** both `updateCategorySchema` and `updateItemSchema` are `createSchema.partial()` without a `.refine((data) => Object.keys(data).length > 0)` check. As a result, an empty `{}` payload is accepted and the service writes an audit row with identical `oldValues` and `newValues`. This is the current behaviour. If a `400` on empty payload is desired, the schemas should add the refine check; the stories should be updated to assert it.
- **`delete` return value:** the API specification lists `DELETE /api/categories/{categoryId}` and `DELETE /api/items/{itemId}` with handler names `categoryController.remove` and `itemController.remove`. The current service implementation does not return the deleted record from `softDelete` (it returns `void`). The stories above state the response is `200` with the record; if the controller returns `204 No Content` or an empty `200`, the stories should be updated to match the actual response shape once the controller contract is confirmed.
- **`softDelete` category audit `oldValues`:** the category soft-delete service does not capture the previous `deletedAt` in `oldValues` (only `newValues` is written). The item soft-delete service does capture both. If the audit format is standardised across the module, the category soft-delete should be updated and the story adjusted.
- **`findById` on a soft-deleted category or item:** the repository's `findById` returns rows regardless of `deletedAt` in some paths (for example, inside the update and restore transactions). The stories above state that `GET` returns `404` for soft-deleted rows because the controller's `getById` handler treats the missing row as `404`. The precise `findById` behaviour is defined by the repository select; tests should verify the HTTP-level behaviour rather than the repository-level behaviour.
- **Category listing excludes soft-deleted rows:** the API specification does not expose an `includeDeleted` parameter for categories. The service's `list` uses `findMany(filters, skip, take)` with an empty filter object; whether soft-deleted rows are excluded depends on the repository's `findMany` select. The stories above state that soft-deleted categories are excluded from `GET /api/categories`. If the repository does not filter them, the stories should be revised; the `GET /api/items/{itemId}` behaviour (which does return `404` for soft-deleted items because `findById` returns `null` or the controller treats it so) is the model to follow.
- **`restore` on an already-active item:** the service's `restore` skips the conflict check when `deletedAt === null`, so restoring an already-active item succeeds and writes an audit row with `oldValues.deletedAt = null` and `newValues.deletedAt = null`. This is captured in US-CAT-011 AC4.
- **No `name` search on categories:** the category list endpoint accepts only pagination parameters. If a `search` filter is later added, the story should be extended.

---

## Change log

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-14 | — | Initial catalog module functional requirements. Thirteen stories, eight scenarios, twenty-four FRs covering categories and items lifecycle, soft delete and restore, and the duplicate-name and missing-category rules. |