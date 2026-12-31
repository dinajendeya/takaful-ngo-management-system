# Inventory - Functional Requirements

**Module:** `src/modules/inventory/`  
**Submodules:** `inventories`, `transactions`  
**Endpoints covered:** 12 (see `docs/API-specification.md`)  
**Authorization reference:** `docs/authorization.md` §4.6  
**Stories:** 12 · **Scenarios:** 14 · **FRs:** 40

---

## 3.6.1 User Stories (with acceptance criteria)

### Inventories (`/api/inventories`)

#### US-INV-001: Authenticated admin, invenotory manager or branch manager list inventories

**As an** authenticated `ADMIN`, `INVENTORY_MANAGER` or `BRANCH_MANAGER` user
**I want** to list inventories with search and pagination
**So that** I can browse the warehouse directory

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN`, `INVENTORY_MANAGER` or `BRANCH_MANAGER` user, when the user submits `GET /api/inventories` with no query parameters, then the response is `200` with `data` containing up to 20 inventories and `meta` containing `{ page: 1, limit: 20, total, totalPages }`.
- AC2: Given the `search` query parameter, when the user submits `GET /api/inventories?search=main`, then `data` contains only inventories whose searchable fields match `main` and `meta.total` reflects the filtered count.
- AC3: Given a `search` shorter than 1 character or longer than 150 characters, when the request is validated, then the response is `400` with a validation error on the `search` field.
- AC4: Given a `page` and `limit` in the query, when the user submits `GET /api/inventories?page=2&limit=10`, then `data` contains the second page of up to 10 inventories and `meta.page` is `2`.
- AC5: Given a `limit` greater than 100, when the request is validated, then the response is `400` with a validation error on the `limit` field.
- AC6: Given an authenticated `BRANCH_MANAGER` whose `branchId` is `B1`, when the user submits `GET /api/inventories`, then `data` contains only inventories whose `branchId = B1` and `meta.total` reflects the branch-filtered count.
- AC7: Given an authenticated `BRANCH_MANAGER` whose `branchId` is `NULL`, when the user submits `GET /api/inventories`, then `data` is not branch-scoped (the branch filter is only applied when the caller has a branch assigned).
- AC8: Given a request without a valid access token, when the request is processed, then the response is `401`.
- AC9: Given a request that its user role is not Admin, Invenotory Manager or Branch Manager, when the request is processed, then the response is `403`.

**Traceability:** FR-INV-001, FR-INV-002, FR-INV-003  
**Endpoints:** `GET /api/inventories`  
**Tests:** `tests/modules/inventory/inventories/list.test.ts`  

##### Scenario S-INV-001: Branch manager lists inventories and sees only their branch

**Given** an authenticated `BRANCH_MANAGER` whose `branchId` is `B1`
**And** inventories `I1` (branch `B1`) and `I2` (branch `B2`) exist
**When** the user submits `GET /api/inventories`
**Then** the response is `200`
**And** `data` contains `I1` and does not contain `I2`
**And** `meta.total` reflects only inventories in branch `B1`

**Traceability:** FR-INV-003  
**Tests:** `tests/modules/inventory/inventories/list-branch-scoping.test.ts`

---

#### US-INV-002: Authenticated a`ADMIN`, `INVENTORY_MANAGER` or `BRANCH_MANAGER` user reads a single inventory

**As an** authenticated `ADMIN`, `INVENTORY_MANAGER` or `BRANCH_MANAGER` user
**I want** to read a single inventory
**So that** I can view its metadata

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN`, `INVENTORY_MANAGER` or `BRANCH_MANAGER` user and an existing inventory id, when the user submits `GET /api/inventories/{inventoryId}`, then the response is `200` with the inventory record.
- AC2: Given an authenticated `BRANCH_MANAGER` whose `branchId` matches the inventory's `branchId`, when the user submits `GET /api/inventories/{inventoryId}`, then the response is `200` with the inventory record.
- AC3: Given an authenticated `BRANCH_MANAGER` whose `branchId` does not match the inventory's `branchId`, when the user submits `GET /api/inventories/{inventoryId}`, then the response is `403` with the message `Forbidden`.
- AC4: Given an authenticated `BRANCH_MANAGER` whose `branchId` is `NULL`, when the user submits `GET /api/inventories/{inventoryId}`, then the response is `403` with the message `Forbidden`.
- AC5: Given a `{inventoryId}` that does not correspond to any inventory, when the request is processed, then the response is `404` with the message `Inventory not found`.
- AC6: Given a `{inventoryId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `inventoryId` parameter.
- AC7: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-INV-004, FR-INV-005
**Endpoints:** `GET /api/inventories/{inventoryId}`
**Tests:** `tests/modules/inventory/inventories/get.test.ts`

##### Scenario S-INV-002: Branch manager reads an inventory outside their branch

**Given** an authenticated `BRANCH_MANAGER` whose `branchId` is `B1`
**And** an inventory `I2` whose `branchId = B2`
**When** the user submits `GET /api/inventories/{I2}`
**Then** the response is `403` with the message `Forbidden`

**Traceability:** FR-INV-005  
**Tests:** `tests/modules/inventory/inventories/get-branch-forbidden.test.ts`

---

#### US-INV-003: Authenticated `ADMIN`, `INVENTORY_MANAGER` or `BRANCH_MANAGER` user reads inventory stock

**As an** authenticated `ADMIN`, `INVENTORY_MANAGER` or `BRANCH_MANAGER` user
**I want** to read the stock breakdown of an inventory
**So that** I can see the available items and packed parcels

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN`, `INVENTORY_MANAGER` or `BRANCH_MANAGER` user and an existing inventory id, when the user submits `GET /api/inventories/{inventoryId}/stock`, then the response is `200` with `{ items, parcels }` where `items` is the inventory's item stock rows and `parcels` is the inventory's parcel stock rows.
- AC2: Given an authenticated `BRANCH_MANAGER` whose `branchId` matches the inventory's `branchId`, when the user submits `GET /api/inventories/{inventoryId}/stock`, then the response is `200` with the same shape as the authenticated response.
- AC3: Given an authenticated `BRANCH_MANAGER` whose `branchId` does not match the inventory's `branchId`, when the user submits `GET /api/inventories/{inventoryId}/stock`, then the response is `403` with the message `Forbidden`.
- AC4: Given a `{inventoryId}` that does not correspond to any inventory, when the request is processed, then the response is `404` with the message `Inventory not found`.
- AC5: Given a `{inventoryId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `inventoryId` parameter.
- AC6: Given an inventory that has no item stock and no parcel stock, when the user submits `GET /api/inventories/{inventoryId}/stock`, then the response is `200` with `{ items: [], parcels: [] }`.
- AC7: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-INV-006, FR-INV-007
**Endpoints:** `GET /api/inventories/{inventoryId}/stock`
**Tests:** `tests/modules/inventory/inventories/stock.test.ts`

---

#### US-INV-004: `ADMIN` or `BRANCH_MANAGER` creates an inventory

**As an** `ADMIN` or `BRANCH_MANAGER` user
**I want** to create an inventory under a branch
**So that** items and parcels can be stocked in it

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `BRANCH_MANAGER` user and a valid payload (`name`, `branchId`, optional `location`), when the user submits `POST /api/inventories`, then the response is `201` with the created inventory and `isActive = true`.
- AC2: Given a successful creation, when the response is returned, then `created_by_id` is set to the acting user's id and an audit row with `action = CREATE` and `entityType = INVENTORY` is written in the same transaction.
- AC3: Given a `name` that already exists on another inventory in the same branch, when the request is processed, then the response is `409` with the message `An inventory with this name already exists in this branch` and no inventory is created.
- AC4: Given a `branchId` that does not correspond to an existing branch, when the request is processed, then the response is `404` with the message `Branch not found`.
- AC5: Given a `BRANCH_MANAGER` whose `branchId` does not equal the payload's `branchId`, when the request is processed, then the response is `403` with the message `Forbidden` and no inventory is created.
- AC6: Given a `BRANCH_MANAGER` whose `branchId` is `NULL`, when the user submits `POST /api/inventories`, then the response is `403` with the message `Forbidden` and no inventory is created.
- AC7: Given a payload that fails validation (`name` shorter than 1 or longer than 150 characters, `branchId` not a positive integer string), when the request is validated, then the response is `400` with a validation error on the offending field.
- AC8: Given a non-`ADMIN`, non-`BRANCH_MANAGER`, non-`INVENTORY_MANAGER` authenticated staff user, when the user submits `POST /api/inventories`, then the response is `403`.
- AC9: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-INV-008, FR-INV-009, FR-INV-010
**Endpoints:** `POST /api/inventories`
**Tests:** `tests/modules/inventory/inventories/create.test.ts`

##### Scenario S-INV-003: Creating an inventory in a branch where the name is taken is refused

**Given** an authenticated `ADMIN` user
**And** an inventory already exists in branch `B1` with `name = "Main Warehouse"`
**When** the user submits `POST /api/inventories` with `branchId = B1` and `name = "Main Warehouse"`
**Then** the response is `409` with the message `An inventory with this name already exists in this branch`
**And** no inventory is created
**And** no audit row is written

**Traceability:** FR-INV-010  
**Tests:** `tests/modules/inventory/inventories/create-duplicate-name.test.ts`

##### Scenario S-INV-004: Branch manager creates an inventory in another branch

**Given** an authenticated `BRANCH_MANAGER` whose `branchId` is `B1`
**When** the user submits `POST /api/inventories` with `branchId = B2` and an otherwise valid payload
**Then** the response is `403` with the message `Forbidden`
**And** no inventory is created
**And** no audit row is written

**Traceability:** FR-INV-009  
**Tests:** `tests/modules/inventory/inventories/create-branch-forbidden.test.ts`

---

#### US-INV-005: Admin, branch manager, or inventory manager updates an inventory

**As an** `ADMIN`, `BRANCH_MANAGER`, or `INVENTORY_MANAGER` user
**I want** to update an inventory's name or location
**So that** its metadata stays accurate

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN`, `BRANCH_MANAGER`, or `INVENTORY_MANAGER` user and an existing inventory id, when the user submits `PATCH /api/inventories/{inventoryId}` with at least one field (`name`, `location`), then the response is `200` with the updated inventory.
- AC2: Given a successful update, when the response is returned, then an audit row with `action = UPDATE` and `entityType = INVENTORY` is written in the same transaction, with `oldValues` containing the previous inventory record and `newValues` containing the updated inventory record.
- AC3: Given a `name` that already exists on another inventory in the same branch, when the request is processed, then the response is `409` with the message `An inventory with this name already exists in this branch` and no update is persisted.
- AC4: Given a `BRANCH_MANAGER` whose `branchId` does not match the inventory's `branchId`, when the user submits `PATCH /api/inventories/{inventoryId}`, then the response is `403` with the message `Forbidden`.
- AC5: Given a `BRANCH_MANAGER` whose `branchId` is `NULL`, when the user submits `PATCH /api/inventories/{inventoryId}`, then the response is `403` with the message `Forbidden`.
- AC6: Given a payload that fails validation (`name` shorter than 1 or longer than 150 characters), when the request is validated, then the response is `400` with a validation error on the offending field.
- AC7: Given a `{inventoryId}` that does not correspond to any inventory, when the request is processed, then the response is `404` with the message `Inventory not found`.
- AC8: Given a `{inventoryId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `inventoryId` parameter.
- AC9: Given a non-`ADMIN`, non-`BRANCH_MANAGER`, non-`INVENTORY_MANAGER` authenticated staff user, when the user submits `PATCH /api/inventories/{inventoryId}`, then the response is `403`.
- AC10: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-INV-011, FR-INV-012, FR-INV-013  
**Endpoints:** `PATCH /api/inventories/{inventoryId}`  
**Tests:** `tests/modules/inventory/inventories/update.test.ts`

##### Scenario S-INV-005: Branch manager updates an inventory outside their branch

**Given** an authenticated `BRANCH_MANAGER` whose `branchId` is `B1`
**And** an inventory `I2` whose `branchId = B2`
**When** the user submits `PATCH /api/inventories/{I2}` with any valid field
**Then** the response is `403` with the message `Forbidden`
**And** `I2` is unchanged
**And** no audit row is written

**Traceability:** FR-INV-013  
**Tests:** `tests/modules/inventory/inventories/update-branch-forbidden.test.ts`

---

#### US-INV-006: Admin or branch manager deactivates an inventory

**As an** `ADMIN` or `BRANCH_MANAGER` user
**I want** to deactivate an inventory
**So that** it can no longer be the source or destination of new transactions

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `BRANCH_MANAGER` user and an existing inventory id, when the user submits `DELETE /api/inventories/{inventoryId}`, then the response is `200` with no body (the handler is a deactivation, not a hard delete).
- AC2: Given a successful deactivation, when the response is returned, then the inventory's `isActive` is `false`.
- AC3: Given a successful deactivation, when the response is returned, then an audit row with `action = DEACTIVATE` and `entityType = INVENTORY` is written in the same transaction, with `oldValues` containing `{ isActive: true }` and `newValues` containing `{ isActive: false }`.
- AC4: Given an already-inactive inventory, when the user submits `DELETE /api/inventories/{inventoryId}`, then the response is `200`, the inventory's `isActive` remains `false`, and an audit row is written with `oldValues` and `newValues` both containing `{ isActive: false }`.
- AC5: Given a `BRANCH_MANAGER` whose `branchId` does not match the inventory's `branchId`, when the user submits `DELETE /api/inventories/{inventoryId}`, then the response is `403` with the message `Forbidden` and no deactivation is performed.
- AC6: Given a `BRANCH_MANAGER` whose `branchId` is `NULL`, when the user submits `DELETE /api/inventories/{inventoryId}`, then the response is `403` with the message `Forbidden` and no deactivation is performed.
- AC7: Given a `{inventoryId}` that does not correspond to any inventory, when the request is processed, then the response is `404` with the message `Inventory not found`.
- AC8: Given a non-`ADMIN`, non-`BRANCH_MANAGER` authenticated staff user, when the user submits `DELETE /api/inventories/{inventoryId}`, then the response is `403`.
- AC9: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-INV-014, FR-INV-015, FR-INV-016  
**Endpoints:** `DELETE /api/inventories/{inventoryId}`  
**Tests:** `tests/modules/inventory/inventories/deactivate.test.ts`  

##### Scenario S-INV-006: Deactivating an inventory is idempotent

**Given** an authenticated `ADMIN` user
**And** an inventory `I1` whose `isActive = true`
**When** the user submits `DELETE /api/inventories/{I1}`
**Then** the response is `200`
**And** `I1`'s `isActive` becomes `false`
**And** an audit row with `action = DEACTIVATE`, `oldValues = { isActive: true }`, and `newValues = { isActive: false }` is written
**When** the user submits `DELETE /api/inventories/{I1}` a second time
**Then** the response is `200`
**And** `I1`'s `isActive` remains `false`
**And** an audit row with `action = DEACTIVATE`, `oldValues = { isActive: false }`, and `newValues = { isActive: false }` is written

**Traceability:** FR-INV-015, FR-INV-016  
**Tests:** `tests/modules/inventory/inventories/deactivate-idempotent.test.ts`

---

### Inventory transactions (`/api/inventory-transactions`)

#### US-INV-007: Admin or inventory manager lists inventory transactions

**As an** `ADMIN` or `INVENTORY_MANAGER` user
**I want** to list inventory transactions with filters and pagination
**So that** I can audit stock movements

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user, when the user submits `GET /api/inventory-transactions` with no query parameters, then the response is `200` with `data` containing up to 20 transactions and `meta` containing `{ page: 1, limit: 20, total, totalPages }`.
- AC2: Given the `transactionType` query parameter, when the user submits `GET /api/inventory-transactions?transactionType=TRANSFER`, then `data` contains only transactions with `transactionType = TRANSFER` and `meta.total` reflects the filtered count.
- AC3: Given a `transactionType` that is not one of the `InventoryTransactionType` enum values (`DONATION`, `TRANSFER`, `PROJECT_ALLOCATION`, `ADJUSTMENT`, `DISTRIBUTION`, `PACKING`), when the request is validated, then the response is `400` with a validation error on the `transactionType` field.
- AC4: Given the `search` query parameter, when the user submits `GET /api/inventory-transactions?search=transfer`, then `data` contains only transactions whose searchable fields match `transfer`.
- AC5: Given a `search` shorter than 1 character or longer than 150 characters, when the request is validated, then the response is `400` with a validation error on the `search` field.
- AC6: Given a `page` and `limit` in the query, when the user submits `GET /api/inventory-transactions?page=2&limit=10`, then `data` contains the second page of up to 10 transactions and `meta.page` is `2`.
- AC7: Given a `limit` greater than 100, when the request is validated, then the response is `400` with a validation error on the `limit` field.
- AC8: Given an authenticated `INVENTORY_MANAGER` user, when the user submits `GET /api/inventory-transactions`, then the response is `200` with the same shape as the `ADMIN` response.
- AC9: Given a non-`ADMIN`, non-`INVENTORY_MANAGER` authenticated staff user, when the user submits `GET /api/inventory-transactions`, then the response is `403`.
- AC10: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-INV-017, FR-INV-018, FR-INV-019  
**Endpoints:** `GET /api/inventory-transactions`  
**Tests:** `tests/modules/inventory/transactions/list.test.ts`

---

#### US-INV-008: Admin or inventory manager reads a single inventory transaction

**As an** `ADMIN` or `INVENTORY_MANAGER` user
**I want** to read a single inventory transaction
**So that** I can view its item and parcel lines

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `INVENTORY_MANAGER` user and an existing transaction id, when the user submits `GET /api/inventory-transactions/{transactionId}`, then the response is `200` with the transaction record including its item and parcel lines.
- AC2: Given a `{transactionId}` that does not correspond to any transaction, when the request is processed, then the response is `404` with the message `Inventory Transaction not found`.
- AC3: Given a `{transactionId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `transactionId` parameter.
- AC4: Given a non-`ADMIN`, non-`INVENTORY_MANAGER` authenticated staff user, when the user submits `GET /api/inventory-transactions/{transactionId}`, then the response is `403`.
- AC5: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-INV-020
**Endpoints:** `GET /api/inventory-transactions/{transactionId}`
**Tests:** `tests/modules/inventory/transactions/get.test.ts`

---

#### US-INV-009: Admin or inventory manager creates a transfer between two inventories

**As an** `ADMIN` or `INVENTORY_MANAGER` user
**I want** to transfer items and parcels between two inventories
**So that** stock can be rebalanced between warehouses

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `INVENTORY_MANAGER` user and a valid payload (`sourceInventoryId`, `destinationInventoryId`, at least one of `items` or `parcels`, optional `notes`), when the user submits `POST /api/inventory-transactions/transfer`, then the response is `201` with the created transaction whose `transactionType = TRANSFER`.
- AC2: Given a successful transfer, when the response is returned, then in a single database transaction: the source inventory's item stock is decremented by each `items` entry, the source inventory's parcel stock is decremented by each `parcels` entry, the destination inventory's item stock is incremented by each `items` entry, the destination inventory's parcel stock is incremented by each `parcels` entry, the transaction row is created with its item and parcel lines, and an audit row with `action = TRANSFER` and `entityType = INVENTORY_TRANSACTION` is written.
- AC3: Given a `sourceInventoryId` that does not correspond to any inventory, when the request is processed, then the response is `404` with the message `Source inventory not found` and no stock changes are applied.
- AC4: Given a `destinationInventoryId` that does not correspond to any inventory, when the request is processed, then the response is `404` with the message `Destination inventory not found` and no stock changes are applied.
- AC5: Given a source inventory whose `isActive = false`, when the request is processed, then the response is `400` with the message `Source inventory is inactive` and no stock changes are applied.
- AC6: Given a destination inventory whose `isActive = false`, when the request is processed, then the response is `400` with the message `Destination inventory is inactive` and no stock changes are applied.
- AC7: Given `sourceInventoryId` equal to `destinationInventoryId`, when the request is validated, then the response is `400` with a validation error on the `destinationInventoryId` field and the message `Source and destination inventories must be different for a transfer`.
- AC8: Given an `items` entry whose `quantity` is zero or negative, when the request is validated, then the response is `400` with a validation error on the offending `quantity` field.
- AC9: Given a `parcels` entry whose `quantity` is not a positive integer, when the request is validated, then the response is `400` with a validation error on the offending `quantity` field.
- AC10: Given a payload with empty `items` and empty `parcels`, when the request is validated, then the response is `400` with a validation error on the `items` field and the message `A transaction must contain at least one item or parcel`.
- AC11: Given a payload whose `items` or `parcels` reference a non-existent item or parcel template, when the transaction is executed, then the response is `404` (or a database-level foreign-key error surfaced as `400`/`409`) and no stock changes are applied.
- AC12: Given a non-`ADMIN`, non-`INVENTORY_MANAGER` authenticated staff user, when the user submits `POST /api/inventory-transactions/transfer`, then the response is `403`.
- AC13: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-INV-021, FR-INV-022, FR-INV-023, FR-INV-024, FR-INV-025  
**Endpoints:** `POST /api/inventory-transactions/transfer`  
**Tests:** `tests/modules/inventory/transactions/transfer.test.ts`

##### Scenario S-INV-007: Transfer to the same inventory is refused

**Given** an authenticated `ADMIN` user
**And** an inventory `I1`
**When** the user submits `POST /api/inventory-transactions/transfer` with `sourceInventoryId = I1` and `destinationInventoryId = I1`
**Then** the response is `400` with a validation error on the `destinationInventoryId` field and the message `Source and destination inventories must be different for a transfer`
**And** no transaction is created
**And** no stock changes are applied

**Traceability:** FR-INV-022  
**Tests:** `tests/modules/inventory/transactions/transfer-same-inventory.test.ts`

##### Scenario S-INV-008: Transfer from an inactive source is refused

**Given** an authenticated `ADMIN` user
**And** a source inventory `I1` whose `isActive = false`
**And** an active destination inventory `I2`
**When** the user submits `POST /api/inventory-transactions/transfer` with `sourceInventoryId = I1` and `destinationInventoryId = I2` and a valid items payload
**Then** the response is `400` with the message `Source inventory is inactive`
**And** no transaction is created
**And** no stock changes are applied
**And** no audit row is written

**Traceability:** FR-INV-024  
**Tests:** `tests/modules/inventory/transactions/transfer-inactive-source.test.ts`

##### Scenario S-INV-009: Transfer applies item and parcel movements in a single transaction

**Given** an authenticated `ADMIN` user
**And** a source inventory `I1` with item `A` stock of 10 and parcel template `P` stock of 3
**And** a destination inventory `I2` with item `A` stock of 0 and parcel template `P` stock of 0
**When** the user submits `POST /api/inventory-transactions/transfer` with `sourceInventoryId = I1`, `destinationInventoryId = I2`, `items = [{ itemId: A, quantity: 4 }]`, and `parcels = [{ parcelTemplateId: P, quantity: 2 }]`
**Then** the response is `201`
**And** in one database transaction `I1`'s item `A` stock becomes 6, `I1`'s parcel `P` stock becomes 1, `I2`'s item `A` stock becomes 4, `I2`'s parcel `P` stock becomes 2, the transaction row is created with `transactionType = TRANSFER`, and an audit row with `action = TRANSFER` is written

**Traceability:** FR-INV-021, FR-INV-023  
**Tests:** `tests/modules/inventory/transactions/transfer-transactional.test.ts`

---

#### US-INV-010: Admin or inventory manager creates a project allocation

**As an** `ADMIN` or `INVENTORY_MANAGER` user
**I want** to allocate parcels from an inventory to a project
**So that** the project's parcel aids can be fulfilled from stock

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `INVENTORY_MANAGER` user and a valid payload (`sourceInventoryId`, optional `destinationInventoryId`, `projectId`, `parcels` non-empty, `items` empty, optional `notes`), when the user submits `POST /api/inventory-transactions/allocation`, then the response is `201` with the created transaction whose `transactionType = PROJECT_ALLOCATION`.
- AC2: Given a successful allocation, when the response is returned, then in a single database transaction: the source inventory's parcel stock is decremented by each `parcels` entry, the destination inventory (the source inventory when `destinationInventoryId` is omitted) receives the parcels, the project's parcel-aid rows are updated to reflect the allocation, the transaction row is created with its parcel lines, and an audit row with `action = PROCESS` and `entityType = INVENTORY_TRANSACTION` is written with `oldValues` and `newValues` capturing the project and its parcel aids.
- AC3: Given a `sourceInventoryId` that does not correspond to any inventory, when the request is processed, then the response is `404` with the message `Source inventory not found` and no stock changes are applied.
- AC4: Given a `projectId` that does not correspond to any project, when the request is processed, then the response is `404` with the message `Project not found` and no stock changes are applied.
- AC5: Given a source inventory whose `isActive = false`, when the request is processed, then the response is `400` with the message `Source inventory is inactive`.
- AC6: Given a destination inventory whose `isActive = false`, when the request is processed, then the response is `400` with the message `Destination inventory is inactive`.
- AC7: Given a payload with `items` non-empty, when the request is validated, then the response is `400` with a validation error on the `parcels` field and the message `Project allocation transactions must contain parcels only`.
- AC8: Given a payload with `parcels` empty, when the request is validated, then the response is `400` with a validation error on the `parcels` field and the message `Project allocation transactions must contain parcels only`.
- AC9: Given a `parcels` entry whose `quantity` is not a positive integer, when the request is validated, then the response is `400` with a validation error on the offending `quantity` field.
- AC10: Given a non-`ADMIN`, non-`INVENTORY_MANAGER` authenticated staff user, when the user submits `POST /api/inventory-transactions/allocation`, then the response is `403`.
- AC11: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-INV-026, FR-INV-027, FR-INV-028, FR-INV-029  
**Endpoints:** `POST /api/inventory-transactions/allocation`  
**Tests:** `tests/modules/inventory/transactions/allocation.test.ts`

##### Scenario S-INV-010: Allocation with items is refused

**Given** an authenticated `ADMIN` user
**When** the user submits `POST /api/inventory-transactions/allocation` with `items` non-empty and `parcels` empty
**Then** the response is `400` with a validation error on the `parcels` field and the message `Project allocation transactions must contain parcels only`
**And** no transaction is created
**And** no stock changes are applied

**Traceability:** FR-INV-028  
**Tests:** `tests/modules/inventory/transactions/allocation-items-not-allowed.test.ts`

##### Scenario S-INV-011: Allocation without a destination inventory defaults to the source inventory

**Given** an authenticated `ADMIN` user
**And** a source inventory `I1` with parcel template `P` stock of 5
**And** a project `PR1` that targets 10 of parcel template `P`
**When** the user submits `POST /api/inventory-transactions/allocation` with `sourceInventoryId = I1`, no `destinationInventoryId`, `projectId = PR1`, and `parcels = [{ parcelTemplateId: P, quantity: 3 }]`
**Then** the response is `201`
**And** the transaction is created with `sourceInventoryId = I1` and `destinationInventoryId = I1`
**And** `I1`'s parcel stock for `P` is decremented by 3 and then incremented by 3 (net zero change to `I1`'s parcel stock)
**And** the project's parcel-aid rows reflect the 3 allocated parcels
**And** an audit row with `action = PROCESS` is written

**Traceability:** FR-INV-027  
**Tests:** `tests/modules/inventory/transactions/allocation-default-destination.test.ts`

---

#### US-INV-011: Admin or inventory manager creates an adjustment

**As an** `ADMIN` or `INVENTORY_MANAGER` user
**I want** to record a stock adjustment on an inventory
**So that** discrepancies found during a stock count can be reconciled

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `INVENTORY_MANAGER` user and a valid payload (`destinationInventoryId`, at least one of `items` or `parcels`, optional `notes`), when the user submits `POST /api/inventory-transactions/adjustment`, then the response is `201` with the created transaction whose `transactionType = ADJUSTMENT`.
- AC2: Given a successful adjustment, when the response is returned, then in a single database transaction: the destination inventory's item and parcel stock are adjusted according to the `items` and `parcels` entries, the transaction row is created with its lines, and an audit row with `action = PROCESS` and `entityType = INVENTORY_TRANSACTION` is written.
- AC3: Given a `destinationInventoryId` that does not correspond to any inventory, when the request is processed, then the response is `404` with the message `Destination inventory not found` and no stock changes are applied.
- AC4: Given a payload with empty `items` and empty `parcels`, when the request is validated, then the response is `400` with a validation error on the `items` field and the message `A transaction must contain at least one item or parcel`.
- AC5: Given an `items` entry whose `quantity` is zero or negative, when the request is validated, then the response is `400` with a validation error on the offending `quantity` field.
- AC6: Given a `parcels` entry whose `quantity` is not a positive integer, when the request is validated, then the response is `400` with a validation error on the offending `quantity` field.
- AC7: Given a non-`ADMIN`, non-`INVENTORY_MANAGER` authenticated staff user, when the user submits `POST /api/inventory-transactions/adjustment`, then the response is `403`.
- AC8: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-INV-030, FR-INV-031, FR-INV-032  
**Endpoints:** `POST /api/inventory-transactions/adjustment`  
**Tests:** `tests/modules/inventory/transactions/adjustment.test.ts`

##### Scenario S-INV-012: Adjustment with no movements is refused

**Given** an authenticated `ADMIN` user
**And** an inventory `I1`
**When** the user submits `POST /api/inventory-transactions/adjustment` with `destinationInventoryId = I1`, `items = []`, and `parcels = []`
**Then** the response is `400` with a validation error on the `items` field and the message `A transaction must contain at least one item or parcel`
**And** no transaction is created
**And** no stock changes are applied

**Traceability:** FR-INV-031  
**Tests:** `tests/modules/inventory/transactions/adjustment-empty-movements.test.ts`

---

#### US-INV-012: Admin or inventory manager packs parcels from loose stock

**As an** `ADMIN` or `INVENTORY_MANAGER` user
**I want** to pack parcels from loose stock in an inventory
**So that** packed parcels are available for allocation, distribution, or donation

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `INVENTORY_MANAGER` user and a valid payload (`inventoryId`, `parcelTemplateId`, `quantityToPack` positive integer, optional `notes`), when the user submits `POST /api/inventory-transactions/packing`, then the response is `201` with the created transaction whose `transactionType = PACKING`, its item lines reflecting the loose stock consumed, and its parcel line reflecting the packed parcels.
- AC2: Given a successful packing, when the response is returned, then in a single database transaction: the inventory's loose item stock for each item in the template is decremented by `quantity × parcel_item_quantity`, the inventory's parcel stock for the template is incremented by `quantityToPack` (creating the inventory-parcel row when absent), the transaction row is created with its item and parcel lines, and an audit row with `action = PROCESS` and `entityType = INVENTORY_TRANSACTION` is written with `oldValues` and `newValues` capturing the inventory's item stock and parcel stock before and after.
- AC3: Given a `parcelTemplateId` that does not correspond to any parcel template, when the request is processed, then the response is `404` with the message `Parcel template not found`.
- AC4: Given a parcel template with no items, when the request is processed, then the response is `400` with the message `Parcel template has no items to pack`.
- AC5: Given an `inventoryId` that does not correspond to any inventory, when the request is processed, then the response is `404` with the message `Inventory not found`.
- AC6: Given an inventory whose `isActive = false`, when the request is processed, then the response is `400` with the message `Inventory is inactive`.
- AC7: Given a template whose items require more loose stock than the inventory holds, when the request is processed, then the response is `400` with the message `Insufficient loose stock for item <itemName>` and no stock changes are applied.
- AC8: Given a `quantityToPack` that is zero or negative or not an integer, when the request is validated, then the response is `400` with a validation error on the `quantityToPack` field.
- AC9: Given a `notes` longer than 5000 characters, when the request is validated, then the response is `400` with a validation error on the `notes` field.
- AC10: Given a non-`ADMIN`, non-`INVENTORY_MANAGER` authenticated staff user, when the user submits `POST /api/inventory-transactions/packing`, then the response is `403`.
- AC11: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-INV-033, FR-INV-034, FR-INV-035, FR-INV-036, FR-INV-037  
**Endpoints:** `POST /api/inventory-transactions/packing`  
**Tests:** `tests/modules/inventory/transactions/packing.test.ts`

##### Scenario S-INV-013: Packing with insufficient loose stock is refused

**Given** an authenticated `ADMIN` user
**And** an inventory `I1` with item `A` loose stock of 4
**And** a parcel template `P` that requires 3 of item `A` per parcel
**When** the user submits `POST /api/inventory-transactions/packing` with `inventoryId = I1`, `parcelTemplateId = P`, and `quantityToPack = 2`
**Then** the response is `400` with the message `Insufficient loose stock for item A`
**And** `I1`'s item `A` stock remains 4
**And** `I1`'s parcel `P` stock is unchanged
**And** no transaction is created
**And** no audit row is written

**Traceability:** FR-INV-036  
**Tests:** `tests/modules/inventory/transactions/packing-insufficient-stock.test.ts`

##### Scenario S-INV-014: Packing locks the inventory row and each item row before reading stock

**Given** an authenticated `ADMIN` user
**And** an inventory `I1` with item `A` loose stock of 10
**And** a parcel template `P` that requires 2 of item `A` per parcel
**When** the user submits `POST /api/inventory-transactions/packing` with `inventoryId = I1`, `parcelTemplateId = P`, and `quantityToPack = 3`
**Then** the packing transaction executes with `SELECT … FOR UPDATE` on the `inventories` row, on each `inventory_items` row ordered by `item_id`, and on the `inventory_parcels` row
**And** `I1`'s item `A` loose stock becomes 4
**And** `I1`'s parcel `P` stock becomes 3 (created if absent, incremented otherwise)
**And** a `PACKING` transaction is created with item lines `[{ itemId: A, quantity: 6 }]` and a parcel line `[{ parcelTemplateId: P, quantity: 3 }]`
**And** an audit row with `action = PROCESS` is written with the previous and new stock values

**Traceability:** FR-INV-033, FR-INV-034, FR-INV-037  
**Tests:** `tests/modules/inventory/transactions/packing-locking.test.ts`

---

## 3.6.2 Scenarios for complex flows (Given/When/Then)

| Scenario | Parent story | Summary |
|---|---|---|
| S-INV-001 | US-INV-001 | Branch manager lists inventories and sees only their branch |
| S-INV-002 | US-INV-002 | Branch manager reads an inventory outside their branch |
| S-INV-003 | US-INV-004 | Creating an inventory in a branch where the name is taken is refused |
| S-INV-004 | US-INV-004 | Branch manager creates an inventory in another branch |
| S-INV-005 | US-INV-005 | Branch manager updates an inventory outside their branch |
| S-INV-006 | US-INV-006 | Deactivating an inventory is idempotent |
| S-INV-007 | US-INV-009 | Transfer to the same inventory is refused |
| S-INV-008 | US-INV-009 | Transfer from an inactive source is refused |
| S-INV-009 | US-INV-009 | Transfer applies item and parcel movements in a single transaction |
| S-INV-010 | US-INV-010 | Allocation with items is refused |
| S-INV-011 | US-INV-010 | Allocation without a destination inventory defaults to the source inventory |
| S-INV-012 | US-INV-011 | Adjustment with no movements is refused |
| S-INV-013 | US-INV-012 | Packing with insufficient loose stock is refused |
| S-INV-014 | US-INV-012 | Packing locks the inventory row and each item row before reading stock |

---

## 3.6.3 Traceability Table (FR-ID ↔ story ↔ endpoint ↔ test)

| FR-ID | Story | Endpoints | Tests |
|---|---|---|---|
| FR-INV-001 | US-INV-001 | `GET /api/inventories` | `tests/modules/inventory/inventories/list.test.ts` |
| FR-INV-002 | US-INV-001 | `GET /api/inventories` | `tests/modules/inventory/inventories/list.test.ts` |
| FR-INV-003 | US-INV-001 | `GET /api/inventories` | `tests/modules/inventory/inventories/list.test.ts`, `tests/modules/inventory/inventories/list-branch-scoping.test.ts` |
| FR-INV-004 | US-INV-002 | `GET /api/inventories/{inventoryId}` | `tests/modules/inventory/inventories/get.test.ts` |
| FR-INV-005 | US-INV-002 | `GET /api/inventories/{inventoryId}` | `tests/modules/inventory/inventories/get.test.ts`, `tests/modules/inventory/inventories/get-branch-forbidden.test.ts` |
| FR-INV-006 | US-INV-003 | `GET /api/inventories/{inventoryId}/stock` | `tests/modules/inventory/inventories/stock.test.ts` |
| FR-INV-007 | US-INV-003 | `GET /api/inventories/{inventoryId}/stock` | `tests/modules/inventory/inventories/stock.test.ts` |
| FR-INV-008 | US-INV-004 | `POST /api/inventories` | `tests/modules/inventory/inventories/create.test.ts` |
| FR-INV-009 | US-INV-004 | `POST /api/inventories` | `tests/modules/inventory/inventories/create.test.ts`, `tests/modules/inventory/inventories/create-branch-forbidden.test.ts` |
| FR-INV-010 | US-INV-004 | `POST /api/inventories` | `tests/modules/inventory/inventories/create.test.ts`, `tests/modules/inventory/inventories/create-duplicate-name.test.ts` |
| FR-INV-011 | US-INV-005 | `PATCH /api/inventories/{inventoryId}` | `tests/modules/inventory/inventories/update.test.ts` |
| FR-INV-012 | US-INV-005 | `PATCH /api/inventories/{inventoryId}` | `tests/modules/inventory/inventories/update.test.ts` |
| FR-INV-013 | US-INV-005 | `PATCH /api/inventories/{inventoryId}` | `tests/modules/inventory/inventories/update.test.ts`, `tests/modules/inventory/inventories/update-branch-forbidden.test.ts` |
| FR-INV-014 | US-INV-006 | `DELETE /api/inventories/{inventoryId}` | `tests/modules/inventory/inventories/deactivate.test.ts` |
| FR-INV-015 | US-INV-006 | `DELETE /api/inventories/{inventoryId}` | `tests/modules/inventory/inventories/deactivate.test.ts`, `tests/modules/inventory/inventories/deactivate-idempotent.test.ts` |
| FR-INV-016 | US-INV-006 | `DELETE /api/inventories/{inventoryId}` | `tests/modules/inventory/inventories/deactivate.test.ts`, `tests/modules/inventory/inventories/deactivate-idempotent.test.ts` |
| FR-INV-017 | US-INV-007 | `GET /api/inventory-transactions` | `tests/modules/inventory/transactions/list.test.ts` |
| FR-INV-018 | US-INV-007 | `GET /api/inventory-transactions` | `tests/modules/inventory/transactions/list.test.ts` |
| FR-INV-019 | US-INV-007 | `GET /api/inventory-transactions` | `tests/modules/inventory/transactions/list.test.ts` |
| FR-INV-020 | US-INV-008 | `GET /api/inventory-transactions/{transactionId}` | `tests/modules/inventory/transactions/get.test.ts` |
| FR-INV-021 | US-INV-009 | `POST /api/inventory-transactions/transfer` | `tests/modules/inventory/transactions/transfer.test.ts`, `tests/modules/inventory/transactions/transfer-transactional.test.ts` |
| FR-INV-022 | US-INV-009 | `POST /api/inventory-transactions/transfer` | `tests/modules/inventory/transactions/transfer.test.ts`, `tests/modules/inventory/transactions/transfer-same-inventory.test.ts` |
| FR-INV-023 | US-INV-009 | `POST /api/inventory-transactions/transfer` | `tests/modules/inventory/transactions/transfer.test.ts`, `tests/modules/inventory/transactions/transfer-transactional.test.ts` |
| FR-INV-024 | US-INV-009 | `POST /api/inventory-transactions/transfer` | `tests/modules/inventory/transactions/transfer.test.ts`, `tests/modules/inventory/transactions/transfer-inactive-source.test.ts` |
| FR-INV-025 | US-INV-009 | `POST /api/inventory-transactions/transfer` | `tests/modules/inventory/transactions/transfer.test.ts` |
| FR-INV-026 | US-INV-010 | `POST /api/inventory-transactions/allocation` | `tests/modules/inventory/transactions/allocation.test.ts` |
| FR-INV-027 | US-INV-010 | `POST /api/inventory-transactions/allocation` | `tests/modules/inventory/transactions/allocation.test.ts`, `tests/modules/inventory/transactions/allocation-default-destination.test.ts` |
| FR-INV-028 | US-INV-010 | `POST /api/inventory-transactions/allocation` | `tests/modules/inventory/transactions/allocation.test.ts`, `tests/modules/inventory/transactions/allocation-items-not-allowed.test.ts` |
| FR-INV-029 | US-INV-010 | `POST /api/inventory-transactions/allocation` | `tests/modules/inventory/transactions/allocation.test.ts` |
| FR-INV-030 | US-INV-011 | `POST /api/inventory-transactions/adjustment` | `tests/modules/inventory/transactions/adjustment.test.ts` |
| FR-INV-031 | US-INV-011 | `POST /api/inventory-transactions/adjustment` | `tests/modules/inventory/transactions/adjustment.test.ts`, `tests/modules/inventory/transactions/adjustment-empty-movements.test.ts` |
| FR-INV-032 | US-INV-011 | `POST /api/inventory-transactions/adjustment` | `tests/modules/inventory/transactions/adjustment.test.ts` |
| FR-INV-033 | US-INV-012 | `POST /api/inventory-transactions/packing` | `tests/modules/inventory/transactions/packing.test.ts`, `tests/modules/inventory/transactions/packing-locking.test.ts` |
| FR-INV-034 | US-INV-012 | `POST /api/inventory-transactions/packing` | `tests/modules/inventory/transactions/packing.test.ts`, `tests/modules/inventory/transactions/packing-locking.test.ts` |
| FR-INV-035 | US-INV-012 | `POST /api/inventory-transactions/packing` | `tests/modules/inventory/transactions/packing.test.ts` |
| FR-INV-036 | US-INV-012 | `POST /api/inventory-transactions/packing` | `tests/modules/inventory/transactions/packing.test.ts`, `tests/modules/inventory/transactions/packing-insufficient-stock.test.ts` |
| FR-INV-037 | US-INV-012 | `POST /api/inventory-transactions/packing` | `tests/modules/inventory/transactions/packing.test.ts`, `tests/modules/inventory/transactions/packing-locking.test.ts` |
| FR-INV-038 | US-INV-009 | `POST /api/inventory-transactions/transfer` | `tests/modules/inventory/transactions/transfer.test.ts` |
| FR-INV-039 | US-INV-010 | `POST /api/inventory-transactions/allocation` | `tests/modules/inventory/transactions/allocation.test.ts` |
| FR-INV-040 | US-INV-012 | `POST /api/inventory-transactions/packing` | `tests/modules/inventory/transactions/packing.test.ts` |

---

## 3.6.4 Functional Requirements (reference list)

| FR-ID | Requirement |
|---|---|
| FR-INV-001 | The system shall list inventories with pagination (`page` default 1, `limit` default 20, maximum 100) to any authenticated staff user, with a `search` filter (1–150 characters). |
| FR-INV-002 | The system shall validate the `search` filter as 1–150 characters and the `limit` as not exceeding 100. |
| FR-INV-003 | The system shall restrict inventory listing for a `BRANCH_MANAGER` with an assigned branch to inventories whose `branch_id` matches the caller's branch. |
| FR-INV-004 | The system shall return a single inventory by id to any authenticated staff user, or `404` with the message `Inventory not found` when no such inventory exists. |
| FR-INV-005 | The system shall restrict inventory detail access for a `BRANCH_MANAGER` to inventories whose `branch_id` matches the caller's branch, returning `403` with the message `Forbidden` otherwise (including when the caller has no assigned branch). |
| FR-INV-006 | The system shall return the stock breakdown `{ items, parcels }` for a single inventory to any authenticated staff user, or `404` when the inventory does not exist. |
| FR-INV-007 | The system shall apply the same branch-scoping rule to `GET /api/inventories/{inventoryId}/stock` as to `GET /api/inventories/{inventoryId}`. |
| FR-INV-008 | The system shall allow `ADMIN`, `BRANCH_MANAGER`, and `INVENTORY_MANAGER` to create an inventory and shall write an audit row with `action = CREATE` and `entityType = INVENTORY` in the same transaction. |
| FR-INV-009 | The system shall restrict `BRANCH_MANAGER` inventory creation to the caller's branch, returning `403` with the message `Forbidden` when the payload's `branchId` does not match the caller's branch or when the caller has no branch. |
| FR-INV-010 | The system shall reject inventory creation when a `name` already exists in the same branch, returning `409` with the message `An inventory with this name already exists in this branch`. |
| FR-INV-011 | The system shall allow `ADMIN`, `BRANCH_MANAGER`, and `INVENTORY_MANAGER` to update an inventory's `name` or `location` and shall write an audit row with `action = UPDATE` and `entityType = INVENTORY`, with `oldValues` and `newValues`. |
| FR-INV-012 | The system shall reject an inventory update when the new `name` already belongs to another inventory in the same branch, returning `409`. |
| FR-INV-013 | The system shall apply the same branch-scoping rule to `PATCH /api/inventories/{inventoryId}` as to `GET /api/inventories/{inventoryId}`. |
| FR-INV-014 | The system shall allow `ADMIN` and `BRANCH_MANAGER` to deactivate an inventory via `DELETE /api/inventories/{inventoryId}`, setting `is_active = false` and writing an audit row with `action = DEACTIVATE` and `entityType = INVENTORY`, with `oldValues` and `newValues` containing `{ isActive }`. |
| FR-INV-015 | The system shall treat inventory deactivation as idempotent: deactivating an already-inactive inventory succeeds, leaves `is_active = false`, and writes an audit row with matching `oldValues` and `newValues`. |
| FR-INV-016 | The system shall apply the same branch-scoping rule to `DELETE /api/inventories/{inventoryId}` as to `GET /api/inventories/{inventoryId}`. |
| FR-INV-017 | The system shall list inventory transactions with pagination (`page` default 1, `limit` default 20, maximum 100) to `ADMIN` and `INVENTORY_MANAGER` only, with `transactionType` and `search` filters. |
| FR-INV-018 | The system shall validate the `transactionType` filter as an `InventoryTransactionType` enum value and the `search` filter as 1–150 characters. |
| FR-INV-019 | The system shall validate the `limit` filter as not exceeding 100. |
| FR-INV-020 | The system shall return a single inventory transaction by id to `ADMIN` and `INVENTORY_MANAGER`, or `404` with the message `Inventory Transaction not found` when no such transaction exists. |
| FR-INV-021 | The system shall allow `ADMIN` and `INVENTORY_MANAGER` to create an inventory `TRANSFER` transaction and shall apply all item and parcel stock movements in a single database transaction, writing an audit row with `action = TRANSFER` and `entityType = INVENTORY_TRANSACTION`. |
| FR-INV-022 | The system shall reject a `TRANSFER` when `sourceInventoryId` equals `destinationInventoryId`, returning `400` with a validation error on the `destinationInventoryId` field and the message `Source and destination inventories must be different for a transfer`. |
| FR-INV-023 | The system shall record item and parcel lines on the created transaction row reflecting the movements applied. |
| FR-INV-024 | The system shall reject a `TRANSFER` when either the source or destination inventory is missing (`404`) or inactive (`400`), with the message `Source inventory not found`, `Destination inventory not found`, `Source inventory is inactive`, or `Destination inventory is inactive` as appropriate. |
| FR-INV-025 | The system shall reject a `TRANSFER` when the `items` and `parcels` arrays are both empty, returning `400` with a validation error on the `items` field and the message `A transaction must contain at least one item or parcel`. |
| FR-INV-026 | The system shall allow `ADMIN` and `INVENTORY_MANAGER` to create an inventory `PROJECT_ALLOCATION` transaction and shall update the source inventory's parcel stock, the destination inventory's parcel stock (defaulting to the source inventory when `destinationInventoryId` is omitted), the project's parcel-aid rows, and the transaction row in a single database transaction, writing an audit row with `action = PROCESS` and `entityType = INVENTORY_TRANSACTION` with `oldValues` and `newValues` capturing the project and its parcel aids. |
| FR-INV-027 | The system shall default the `destinationInventoryId` of a `PROJECT_ALLOCATION` transaction to the `sourceInventoryId` when the payload omits `destinationInventoryId`. |
| FR-INV-028 | The system shall reject a `PROJECT_ALLOCATION` when the `items` array is non-empty or the `parcels` array is empty, returning `400` with a validation error on the `parcels` field and the message `Project allocation transactions must contain parcels only`. |
| FR-INV-029 | The system shall reject a `PROJECT_ALLOCATION` when the referenced project does not exist, returning `404` with the message `Project not found`, and when either inventory is missing (`404`) or inactive (`400`). |
| FR-INV-030 | The system shall allow `ADMIN` and `INVENTORY_MANAGER` to create an inventory `ADJUSTMENT` transaction on a destination inventory and shall apply the item and parcel stock adjustments, create the transaction row, and write an audit row with `action = PROCESS` and `entityType = INVENTORY_TRANSACTION` in a single database transaction. |
| FR-INV-031 | The system shall reject an `ADJUSTMENT` when the `items` and `parcels` arrays are both empty, returning `400` with a validation error on the `items` field and the message `A transaction must contain at least one item or parcel`. |
| FR-INV-032 | The system shall reject an `ADJUSTMENT` when the destination inventory does not exist, returning `404` with the message `Destination inventory not found`. |
| FR-INV-033 | The system shall allow `ADMIN` and `INVENTORY_MANAGER` to create a `PACKING` transaction that consumes loose item stock and produces packed parcel stock, in a single database transaction, writing an audit row with `action = PROCESS` and `entityType = INVENTORY_TRANSACTION` with `oldValues` and `newValues` capturing the inventory's item stock and parcel stock before and after. |
| FR-INV-034 | The system shall, for a `PACKING` transaction, decrement the inventory's loose item stock for each item in the parcel template by `quantityToPack × parcel_item_quantity`, and increment (or create) the inventory's parcel stock for the template by `quantityToPack`. |
| FR-INV-035 | The system shall reject a `PACKING` transaction when the parcel template has no items, returning `400` with the message `Parcel template has no items to pack`. |
| FR-INV-036 | The system shall reject a `PACKING` transaction when the inventory does not have enough loose stock for any required item, returning `400` with the message `Insufficient loose stock for item <itemName>` and applying no stock changes. |
| FR-INV-037 | The system shall execute a `PACKING` transaction with `SELECT … FOR UPDATE` on the inventory row, on each `inventory_items` row ordered by `item_id`, and on the `inventory_parcels` row, so that concurrent packing operations on the same inventory are serialised. |
| FR-INV-038 | The system shall validate the transfer payload (`items` entries with positive `quantity`, `parcels` entries with positive integer `quantity`, `notes` up to 5000 characters) and reject any invalid entry. |
| FR-INV-039 | The system shall validate the allocation payload (`parcels` entries with positive integer `quantity`, `notes` up to 5000 characters) and reject any invalid entry. |
| FR-INV-040 | The system shall validate the packing payload (`quantityToPack` positive integer, `notes` up to 5000 characters) and reject any invalid entry. |

---

## 3.6.5 Known gaps and notes

- **Branch manager without an assigned branch on list:** the list handler computes `branchFilter = requestUser.role === UserRole.BRANCH_MANAGER && requestUser.branchId ? parseId(requestUser.branchId) : undefined`. When a `BRANCH_MANAGER` has no `branchId`, `branchFilter` is `undefined`, so no branch filter is applied and the caller sees all inventories. This contrasts with the detail, stock, update, and deactivate handlers, which return `403` when a `BRANCH_MANAGER` has no branch. US-INV-001 AC7 documents this behaviour. If the intent is to reject branch managers without a branch on list as well, the handler should be updated; the story set should then be revised to assert `403`.
- **`getStock` stock shape:** the response is `{ items, parcels }` where `items` and `parcels` come from `getInventoryItems` and `getInventoryParcels`. The exact field set returned in each row is defined by the repository select and is not enumerated in the API specification. The story does not assert a specific row shape; tests should verify presence/absence of rows rather than exact fields, or the repository select should be documented in `docs/API-specification.md`.
- **`destinationInventoryId` default on allocation:** the schema marks `destinationInventoryId` as optional, and the service defaults it to `sourceInventoryId` when omitted. Because the transaction execution decrements the source and increments the destination, and the default makes them the same, the net effect on the source inventory's parcel stock is zero when `destinationInventoryId` is omitted. This is captured in US-INV-010 and S-INV-011. If the intent is that an allocation with no `destinationInventoryId` should consume the source's parcel stock without adding it back, the service's default should be changed; the story set should then be revised.
- **`PROJECT_ALLOCATION` project parcel-aid update:** the service writes the transaction and audit row, and the audit row's `oldValues`/`newValues` capture the project's parcel aids before and after. The exact repository update to `project_parcels` and `project_parcel_allocations` is performed inside `transactionRepository.execute`, which is not shown in this module. Tests for US-INV-010 should assert the observable effect on `project_parcels` (for example, that the parcel-aid row's status or allocation rows reflect the allocation), rather than assuming the repository shape.
- **`ADJUSTMENT` inventory active check:** the service checks that the destination inventory exists, but does **not** check `isActive`. A deactivated inventory can therefore still receive adjustments. US-INV-011 does not add an acceptance criterion for the inactive case; if adjustments must be rejected on inactive inventories, the service should add the check and the story should add the criterion.
- **`TRANSFER` item/parcel existence check:** the service does not pre-validate that the `itemId` or `parcelTemplateId` values in the payload correspond to existing rows. The foreign keys on `inventory_transaction_items.item_id` and `inventory_transaction_parcels.parcel_template_id` will reject non-existent references at the database level, and the error surfaces as a Prisma error (typically `409` or `500` depending on the controller's error handler). US-INV-009 AC11 states the response is `404` (or a database-level error); the story should be tightened once the controller's error mapping is confirmed.
- **`PACKING` `inventoryId` on the transaction row:** the `PACKING` transaction is created with `destinationInventoryId = inventoryId` and no `sourceInventoryId`. This is the current implementation. The story reflects it (via the audit `oldValues`/`newValues` and the `PACKING` transaction's lines) but does not assert the source/destination fields on the transaction row. If the convention is that packing has no source, the story is consistent; if the convention is that packing uses the same inventory as both source and destination, the story should be updated.
- **No `DELETE` endpoint for inventory transactions:** the API specification lists no delete endpoint for transactions. Transactions are immutable after creation. This is captured implicitly in FR-INV-021, FR-INV-026, FR-INV-030, and FR-INV-033 by the absence of any update or delete FRs.
- **`transactionAuditActions` mapping:** the module maps `InventoryTransactionType` to `AuditAction` values: `DONATION → RECEIVE`, `TRANSFER → TRANSFER`, `PROJECT_ALLOCATION → PROCESS`, `ADJUSTMENT → PROCESS`, `DISTRIBUTION → DISTRIBUTE`, `PACKING → PROCESS`. Stories use the corresponding `AuditAction` per transaction type. Tests should assert the audit action matches the mapping.

---

## Change log

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-14 | — | Initial inventory module functional requirements. Twelve stories, fourteen scenarios, forty FRs covering inventory CRUD, branch scoping for `BRANCH_MANAGER`, stock read, deactivation idempotency, and the four inventory transaction types (`TRANSFER`, `PROJECT_ALLOCATION`, `ADJUSTMENT`, `PACKING`) with their validation, stock-effect, and audit rules. |