# Distribution - Functional Requirements

**Module:** `src/modules/distribution/`  
**Submodules:** `distributions`, `monetary-distributions`, `parcel-distributions`  
**Endpoints covered:** 4 (see `docs/API-specification.md`)  
**Authorization reference:** `docs/authorization.md` §4.8  
**Stories:** 4 · **Scenarios:** 20 · **FRs:** 38

---

## 3.8.1 User Stories (with acceptance criteria)

### Distributions (`/api/distributions`)

#### US-DST-001: Staff user or family principal lists distributions

**As an** `ADMIN`, `FINANCE_MANAGER`, `INVENTORY_MANAGER`, `BRANCH_MANAGER`, `DISTRIBUTOR`, `PROJECT_MANAGER`, or family principal
**I want** to list distributions with filters and pagination
**So that** I can review the distributions I am allowed to see

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user, when the user submits `GET /api/distributions` with no query parameters, then the response is `200` with `data` containing up to 20 distributions and `meta` containing `{ page: 1, limit: 20, total, totalPages }`.
- AC2: Given an authenticated `FINANCE_MANAGER` user, when the user submits `GET /api/distributions`, then `data` contains only distributions that have monetary receipt.
- AC3: Given an authenticated `INVENTORY_MANAGER` user, when the user submits `GET /api/distributions`, then `data` contains only distributions that have at least one parcel receipt.
- AC4: Given an authenticated `BRANCH_MANAGER` whose `branchId` is `B1`, when the user submits `GET /api/distributions`, then `data` contains only distributions whose `branchId = B1`.
- AC5: Given an authenticated `BRANCH_MANAGER` whose `branchId` is `NULL`, when the user submits `GET /api/distributions`, then the response is `403` with the message `Forbidden`.
- AC6: Given an authenticated `DISTRIBUTOR` user, when the user submits `GET /api/distributions`, then `data` contains only distributions whose `distributedById` matches the caller's `id`.
- AC7: Given an authenticated `PROJECT_MANAGER` user, when the user submits `GET /api/distributions`, then `data` contains only distributions whose project's `projectManagerId` matches the caller's `id`.
- AC8: Given an authenticated family principal, when the client submits `GET /api/distributions`, then `data` contains only distributions where the caller's family appears in either the parcel receipts or the monetary receipts.
- AC9: Given a `type` query parameter of `MONETARY` or `PARCEL`, when the user submits `GET /api/distributions?type=MONETARY`, then `data` is filtered to distributions of that type in addition to the caller's authorization scope.
- AC10: Given a `type` query parameter that is not `MONETARY` or `PARCEL`, when the request is validated, then the response is `400` with a validation error on the `type` field.
- AC11: Given a `projectId`, `distributorId`, `branchId`, or `familyId` query parameter, when the user submits the corresponding query, then `data` is filtered to matching distributions in addition to the caller's authorization scope.
- AC12: Given a `startDate` and/or `endDate` query parameter, when the user submits the query, then `data` is filtered to distributions with `distributedAt >= startDate` and/or `distributedAt <= endDate`.
- AC13: Given a `page` and `limit` in the query, when the user submits `GET /api/distributions?page=2&limit=10`, then `data` contains the second page of up to 10 distributions and `meta.page` is `2`.
- AC14: Given a `limit` greater than 100, when the request is validated, then the response is `400` with a validation error on the `limit` field.
- AC15: Given a request without a valid access token, when the request is processed, then the response is `401`.
- AC16: Given an authenticated family principal, when the response is returned, then the `familyId` used to filter the response's nested receipts is the caller's family id (regardless of the `familyId` query parameter).

**Traceability:** FR-DST-001, FR-DST-002, FR-DST-003, FR-DST-004, FR-DST-005, FR-DST-006, FR-DST-007, FR-DST-008  
**Endpoints:** `GET /api/distributions`  
**Tests:** `tests/modules/distribution/distributions/list.test.ts`

##### Scenario S-DST-001: Finance manager lists distributions and sees only monetary ones

**Given** an authenticated `FINANCE_MANAGER` user
**And** distributions `D1` (parcel only), `D2` (monetary only), and `D3` (both parcel and monetary) exist
**When** the user submits `GET /api/distributions`
**Then** the response is `200`
**And** `data` contains `D2` and `D3` and does not contain `D1`

**Traceability:** FR-DST-002
**Tests:** `tests/modules/distribution/distributions/list-finance-scoping.test.ts`

##### Scenario S-DST-002: Inventory manager lists distributions and sees only parcel ones

**Given** an authenticated `INVENTORY_MANAGER` user
**And** distributions `D1` (parcel only), `D2` (monetary only), and `D3` (both parcel and monetary) exist
**When** the user submits `GET /api/distributions`
**Then** the response is `200`
**And** `data` contains `D1` and `D3` and does not contain `D2`

**Traceability:** FR-DST-003  
**Tests:** `tests/modules/distribution/distributions/list-inventory-scoping.test.ts`

##### Scenario S-DST-003: Family principal lists distributions and sees only those that involve their family

**Given** an authenticated family principal whose `id` is `10`
**And** distribution `D1` has a `family_received_parcels` row for family `10`
**And** distribution `D2` has a `family_received_monetaries` row for family `10`
**And** distribution `D3` has neither a parcel receipt nor a monetary receipt for family `10`
**When** the client submits `GET /api/distributions`
**Then** the response is `200`
**And** `data` contains `D1` and `D2` and does not contain `D3`
**And** the nested `receivedParcels` and `receivedMonetaries` in each item are scoped to family `10`

**Traceability:** FR-DST-006, FR-DST-008  
**Tests:** `tests/modules/distribution/distributions/list-family-scoping.test.ts`

##### Scenario S-DST-004: User filters cannot widen the actor's authorization scope

**Given** an authenticated `BRANCH_MANAGER` whose `branchId` is `B1`
**And** distribution `D2` has `branchId = B2`
**When** the user submits `GET /api/distributions?branchId=B2`
**Then** the response is `200`
**And** `data` does not contain `D2` (the caller's branch scope is intersected with the `branchId=B2` filter, producing an empty set)

**Traceability:** FR-DST-001, FR-DST-005  
**Tests:** `tests/modules/distribution/distributions/list-filter-cannot-widen.test.ts`

---

#### US-DST-002: Staff user or family principal reads a single distribution

**As an** `ADMIN`, `FINANCE_MANAGER`, `INVENTORY_MANAGER`, `BRANCH_MANAGER`, `DISTRIBUTOR`, `PROJECT_MANAGER`, or family principal
**I want** to read a single distribution
**So that** I can view its receipts and metadata

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and an existing distribution id, when the user submits `GET /api/distributions/{distributionId}`, then the response is `200` with the distribution including its parcel receipts and monetary receipts.
- AC2: Given an authenticated `FINANCE_MANAGER` user and a distribution that has at least one monetary receipt, when the user submits `GET /api/distributions/{distributionId}`, then the response is `200` with the distribution.
- AC3: Given an authenticated `FINANCE_MANAGER` user and a distribution that has no monetary receipts, when the user submits `GET /api/distributions/{distributionId}`, then the response is `403` with the message `Forbidden`.
- AC4: Given an authenticated `INVENTORY_MANAGER` user and a distribution that has at least one parcel receipt, when the user submits `GET /api/distributions/{distributionId}`, then the response is `200`.
- AC5: Given an authenticated `INVENTORY_MANAGER` user and a distribution that has no parcel receipts, when the user submits `GET /api/distributions/{distributionId}`, then the response is `403` with the message `Forbidden`.
- AC6: Given an authenticated `BRANCH_MANAGER` whose `branchId` matches the distribution's `branchId`, when the user submits `GET /api/distributions/{distributionId}`, then the response is `200`.
- AC7: Given an authenticated `BRANCH_MANAGER` whose `branchId` does not match the distribution's `branchId`, when the user submits `GET /api/distributions/{distributionId}`, then the response is `403` with the message `Forbidden`.
- AC8: Given an authenticated `DISTRIBUTOR` whose `id` matches the distribution's `distributedById`, when the user submits `GET /api/distributions/{distributionId}`, then the response is `200`.
- AC9: Given an authenticated `DISTRIBUTOR` whose `id` does not match the distribution's `distributedById`, when the user submits `GET /api/distributions/{distributionId}`, then the response is `403` with the message `Forbidden`.
- AC10: Given an authenticated `PROJECT_MANAGER` whose `id` matches the distribution's project's `projectManagerId`, when the user submits `GET /api/distributions/{distributionId}`, then the response is `200`.
- AC11: Given an authenticated `PROJECT_MANAGER` whose `id` does not match the distribution's project's `projectManagerId`, when the user submits `GET /api/distributions/{distributionId}`, then the response is `403` with the message `Forbidden`.
- AC12: Given an authenticated family principal whose family appears in the distribution's parcel receipts or monetary receipts, when the client submits `GET /api/distributions/{distributionId}`, then the response is `200` and the nested receipts are scoped to the caller's family.
- AC13: Given an authenticated family principal whose family does not appear in the distribution's receipts, when the client submits `GET /api/distributions/{distributionId}`, then the response is `403` with the message `Forbidden`.
- AC14: Given a `{distributionId}` that does not correspond to any distribution, when the request is processed, then the response is `404` with the message `Distribution record not found`.
- AC15: Given a `{distributionId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `id` parameter.
- AC16: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-DST-009, FR-DST-010, FR-DST-011, FR-DST-012  
**Endpoints:** `GET /api/distributions/{distributionId}`  
**Tests:** `tests/modules/distribution/distributions/get.test.ts`

##### Scenario S-DST-005: A finance manager tries to read a parcel-only distribution

**Given** an authenticated `FINANCE_MANAGER` user
**And** a distribution `D1` that has parcel receipts but no monetary receipts
**When** the user submits `GET /api/distributions/{D1}`
**Then** the response is `403` with the message `Forbidden`

**Traceability:** FR-DST-010
**Tests:** `tests/modules/distribution/distributions/get-finance-forbidden.test.ts`

##### Scenario S-DST-006: A branch manager reads a distribution from another branch

**Given** an authenticated `BRANCH_MANAGER` whose `branchId` is `B1`
**And** a distribution `D2` whose `branchId = B2`
**When** the user submits `GET /api/distributions/{D2}`
**Then** the response is `403` with the message `Forbidden`

**Traceability:** FR-DST-011  
**Tests:** `tests/modules/distribution/distributions/get-branch-forbidden.test.ts`

---

### Monetary distributions (`/api/distributions/monetary`)

#### US-DST-003: Admin, finance manager, branch manager, or distributor creates a monetary distribution

**As an** `ADMIN`, `FINANCE_MANAGER`, `BRANCH_MANAGER`, or `DISTRIBUTOR` user
**I want** to distribute a project monetary aid to a family
**So that** the family receives the aid and the fund and account balances are reduced accordingly

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN`, `FINANCE_MANAGER`, `BRANCH_MANAGER`, or `DISTRIBUTOR` user and a valid payload (`familyId`, `projectMonetaryAidId`, `financialAccountId`, optional `notes` up to 5000 characters), when the user submits `POST /api/distributions/monetary`, then the response is `201` with the created distribution including its `family_received_monetaries` row.
- AC2: Given a successful distribution, when the response is returned, then in a single database transaction: a `distributions` row is created with `familyId`, `branchId = family.branchId`, `projectId = aid.projectId`, and `distributedById = acting user`, a `family_received_monetaries` row is created with the distribution id and the aid id, a `project_expenses` row is created with `category = DIRECT_AID`, `amount = aid.amount`, `family_received_monetary_id = receipt.id`, and `created_by_id = acting user`, a `financial_transactions` row is created with `transactionType = PROJECT_EXPENSE`, `sourceAccountId = financialAccountId`, `projectFundId = fund.id`, `projectExpenseId = expense.id`, `currency = lockedAccount.currency`, and `amount = aid.amount`, the project fund's `updated_at` is touched, and an audit row with `action = DISTRIBUTE`, `entityType = MONETARY_DISTRIBUTION`, and `projectId = distribution.projectId` is written with `oldValues` and `newValues` capturing the fund and account balances and the aid status before and after.
- AC3: Given a `familyId` that does not correspond to any non-deleted family, when the request is processed, then the response is `404` with the message `Family not found`.
- AC4: Given an authenticated `BRANCH_MANAGER` or `DISTRIBUTOR` whose `branchId` does not match the family's `branchId`, when the user submits `POST /api/distributions/monetary`, then the response is `403` with the message `You can only distribute to families in your branch`.
- AC5: Given an authenticated `BRANCH_MANAGER` or `DISTRIBUTOR` whose `branchId` is `NULL`, when the user submits `POST /api/distributions/monetary`, then the response is `403` with the message `You can only distribute to families in your branch`.
- AC6: Given a `projectMonetaryAidId` that does not correspond to any project monetary aid, when the request is processed, then the response is `404` with the message `Project monetary aid not found`.
- AC7: Given a project monetary aid whose `status` is not `ACTIVE` (for example `CANCELLED` or `COMPLETED`), when the request is processed, then the response is `400` with the message `Only active monetary aid can be distributed`.
- AC8: Given a project whose `status` is not `ACTIVE`, when the request is processed, then the response is `400` with the message `Only active projects can distribute monetary aid`.
- AC9: Given a `financialAccountId` that does not correspond to any financial account, when the request is processed, then the response is `404` with the message `Financial account not found`.
- AC10: Given a financial account whose `isActive = false`, when the request is processed, then the response is `400` with the message `Financial account is not active`.
- AC11: Given a project and financial account pair that do not have a `project_funds` row, when the request is processed, then the response is `400` with the message `No funds have been allocated to this project for this financial account`.
- AC12: Given a monetary aid whose `currency` is `NULL` or differs from the financial account's `currency`, when the request is processed, then the response is `400` with the message `Financial account currency must match the monetary aid currency`.
- AC13: Given a family that has already received this monetary aid, when the request is processed, then the response is `400` with the message `Family has already received this monetary aid`.
- AC14: Given a project fund whose `allocatedBalance` is less than `aid.amount`, when the request is processed, then the response is `400` with the message `Insufficient funds in Project Fund` and no distribution is created.
- AC15: Given a financial account whose `balance` is less than `aid.amount`, when the request is processed, then the response is `400` with the message `Insufficient funds in Financial Account` and no distribution is created.
- AC16: Given a payload that fails validation (`familyId`, `projectMonetaryAidId`, or `financialAccountId` not a positive integer string; `notes` longer than 5000 characters), when the request is validated, then the response is `400` with a validation error on the offending field.
- AC17: Given a non-`ADMIN`, non-`FINANCE_MANAGER`, non-`BRANCH_MANAGER`, non-`DISTRIBUTOR` authenticated staff user, when the user submits `POST /api/distributions/monetary`, then the response is `403`.
- AC18: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-DST-013, FR-DST-014, FR-DST-015, FR-DST-016, FR-DST-017, FR-DST-018, FR-DST-019, FR-DST-020, FR-DST-021, FR-DST-022  
**Endpoints:** `POST /api/distributions/monetary`  
**Tests:** `tests/modules/distribution/monetary-distributions/create.test.ts`

##### Scenario S-DST-007: Distributing a monetary aid marks the aid as completed when the target is reached

**Given** an authenticated `ADMIN` user
**And** a project monetary aid `A1` with `targetQuantity = 1` and `status = ACTIVE`
**And** a family `F1` that has not received `A1`
**When** the user submits `POST /api/distributions/monetary` with `familyId = F1` and `projectMonetaryAidId = A1`
**Then** the response is `201`
**And** in the same transaction `A1`'s `status` becomes `COMPLETED`
**And** an audit row for the aid status update is written with `action = UPDATE`, `entityType = PROJECT_MONETARY_AID`, `oldValues = { status: "ACTIVE" }`, and `newValues = { status: "COMPLETED" }`

**Traceability:** FR-DST-017  
**Tests:** `tests/modules/distribution/monetary-distributions/create-completes-aid.test.ts`

##### Scenario S-DST-008: Distributing a monetary aid with insufficient project fund balance is refused

**Given** an authenticated `ADMIN` user
**And** a project monetary aid `A1` with `amount = 100` and `currency = "USD"`
**And** a project fund `F1` with `allocatedBalance = 50 USD`
**When** the user submits `POST /api/distributions/monetary` with `projectMonetaryAidId = A1` and the fund's financial account
**Then** the response is `400` with the message `Insufficient funds in Project Fund`
**And** no distribution is created
**And** no project expense is created
**And** no financial transaction is created
**And** the fund balance remains 50

**Traceability:** FR-DST-021  
**Tests:** `tests/modules/distribution/monetary-distributions/create-insufficient-fund.test.ts`

##### Scenario S-DST-009: Distributing a monetary aid with insufficient bank balance is refused

**Given** an authenticated `ADMIN` user
**And** a project monetary aid `A1` with `amount = 100` and `currency = "USD"`
**And** a project fund `F1` with `allocatedBalance = 500 USD`
**And** the fund's financial account `A1` with `balance = 50 USD`
**When** the user submits `POST /api/distributions/monetary` with `projectMonetaryAidId = A1` and `financialAccountId = A1`
**Then** the response is `400` with the message `Insufficient funds in Financial Account`
**And** no distribution is created
**And** no balances are changed

**Traceability:** FR-DST-022  
**Tests:** `tests/modules/distribution/monetary-distributions/create-insufficient-bank.test.ts`

##### Scenario S-DST-010: Distributing a monetary aid to a family that already received it is refused

**Given** an authenticated `ADMIN` user
**And** a project monetary aid `A1`
**And** a family `F1` that already has a `family_received_monetaries` row for `A1`
**When** the user submits `POST /api/distributions/monetary` with `familyId = F1` and `projectMonetaryAidId = A1`
**Then** the response is `400` with the message `Family has already received this monetary aid`
**And** no distribution is created
**And** no balances are changed

**Traceability:** FR-DST-020  
**Tests:** `tests/modules/distribution/monetary-distributions/create-duplicate-receipt.test.ts`

##### Scenario S-DST-011: A branch manager tries to distribute a monetary aid to a family outside their branch

**Given** an authenticated `BRANCH_MANAGER` whose `branchId` is `B1`
**And** a family `F1` whose `branchId` is `B2`
**When** the user submits `POST /api/distributions/monetary` with `familyId = F1` and a valid aid and account
**Then** the response is `403` with the message `You can only distribute to families in your branch`
**And** no distribution is created

**Traceability:** FR-DST-016
**Tests:** `tests/modules/distribution/monetary-distributions/create-branch-forbidden.test.ts`

##### Scenario S-DST-012: Distributing a monetary aid locks the account, project, fund, and aid rows before reading balances

**Given** an authenticated `ADMIN` user
**And** a project monetary aid `A1` with `amount = 50` and `currency = "USD"`
**And** a project fund `F1` with `allocatedBalance = 500 USD`
**And** a financial account `A2` with `balance = 500 USD`
**When** the user submits `POST /api/distributions/monetary` with `projectMonetaryAidId = A1` and `financialAccountId = A2`
**Then** the distribution transaction executes with `SELECT … FOR UPDATE` on `financial_accounts`, `projects`, `project_funds`, and `project_monetary_aids` rows in that order
**And** after locking, the aid's `status` and the account's `currency` are re-read from the committed state
**And** a `distributions` row is created with `familyId`, `branchId = family.branchId`, and `projectId = aid.projectId`
**And** a `family_received_monetaries` row is created for the family and the aid
**And** a `project_expenses` row is created with `category = DIRECT_AID`, `amount = 50`, and `family_received_monetary_id = receipt.id`
**And** a `financial_transactions` row is created with `transactionType = PROJECT_EXPENSE`, `sourceAccountId = A2`, `projectFundId = F1`, `projectExpenseId = expense.id`, and `currency = A2.currency`
**And** an audit row with `action = DISTRIBUTE` and `entityType = MONETARY_DISTRIBUTION` is written with `oldValues` and `newValues` capturing the fund and account balances before and after

**Traceability:** FR-DST-014, FR-DST-015, FR-DST-018, FR-DST-019
**Tests:** `tests/modules/distribution/monetary-distributions/create-locking.test.ts`

---

### Parcel distributions (`/api/distributions/parcels`)

#### US-DST-004: Admin, branch manager, or distributor creates a parcel distribution

**As an** `ADMIN`, `BRANCH_MANAGER`, or `DISTRIBUTOR` user
**I want** to distribute one or more project parcel aids to a family
**So that** the family receives the parcels and the inventory and project-allocated stock are decremented

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN`, `BRANCH_MANAGER`, or `DISTRIBUTOR` user and a valid payload (`projectId`, `familyId`, `parcelTemplateIds` array of at least one distinct id, optional `notes`), when the user submits `POST /api/distributions/parcels`, then the response is `201` with the created distribution including its `family_received_parcels` rows.
- AC2: Given a successful distribution, when the response is returned, then in a single database transaction: a `distributions` row is created with `familyId`, `branchId = family.branchId`, `projectId`, and `distributedById = acting user`, a `family_received_parcels` row is created for each selected parcel template, an `inventory_transactions` row of type `DISTRIBUTION` is created per source inventory with the selected parcel lines, the inventory's parcel stock is decremented by 1 for each selected template, the project's parcel allocation is decremented by 1 for each selected template, the project parcel's status is recalculated, the project's status is recalculated from its parcel statuses, and an audit row with `action = DISTRIBUTE` and `entityType = PARCEL_DISTRIBUTION` is written with `oldValues` and `newValues` capturing the project status, project parcels, and inventory stocks before and after.
- AC3: Given a `familyId` that does not correspond to any non-deleted family, when the request is processed, then the response is `404` with the message `Family not found`.
- AC4: Given an authenticated `BRANCH_MANAGER` or `DISTRIBUTOR` whose `branchId` does not match the family's `branchId`, when the user submits `POST /api/distributions/parcels`, then the response is `403` with the message `You can only distribute to families in your branch`.
- AC5: Given an authenticated `BRANCH_MANAGER` or `DISTRIBUTOR` whose `branchId` is `NULL`, when the user submits `POST /api/distributions/parcels`, then the response is `403` with the message `You can only distribute to families in your branch`.
- AC6: Given a `projectId` that does not correspond to any project, when the request is processed, then the response is `404` with the message `Project not found`.
- AC7: Given a project whose `status` is not `ACTIVE`, when the request is processed, then the response is `400` with the message `Only active projects can distribute parcels`.
- AC8: Given a `parcelTemplateIds` array containing a template that is not part of the selected project's parcel aids, when the request is processed, then the response is `400` with the message `This parcel is not part of the selected project`.
- AC9: Given a selected project parcel whose `status` is not `ACTIVE`, when the request is processed, then the response is `400` with the message `A selected parcel is not active`.
- AC10: Given a selected project parcel that has no allocation with `availableQuantity > 0` and matching inventory stock, when the request is processed, then the response is `400` with the message `Insufficient stock for selected parcel`.
- AC11: Given a family that has already received a selected parcel for this project, when the request is processed, then the response is `400` with the message `This family has already received a selected parcel for this project`.
- AC12: Given a `parcelTemplateIds` array that contains duplicate ids, when the request is validated, then the response is `400` with a validation error on the `parcelTemplateIds` field and the message `Duplicate parcel templates are not allowed`.
- AC13: Given a `parcelTemplateIds` array that is empty, when the request is validated, then the response is `400` with a validation error on the `parcelTemplateIds` field and the message `At least one parcel must be selected`.
- AC14: Given a `projectId`, `familyId`, or any `parcelTemplateIds` entry that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the offending field.
- AC15: Given a `notes` longer than 5000 characters, when the request is validated, then the response is `400` with a validation error on the `notes` field.
- AC16: Given a non-`ADMIN`, non-`BRANCH_MANAGER`, non-`DISTRIBUTOR` authenticated staff user, when the user submits `POST /api/distributions/parcels`, then the response is `403`.
- AC17: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-DST-023, FR-DST-024, FR-DST-025, FR-DST-026, FR-DST-027, FR-DST-028, FR-DST-029, FR-DST-030, FR-DST-031, FR-DST-032  
**Endpoints:** `POST /api/distributions/parcels`  
**Tests:** `tests/modules/distribution/parcel-distributions/create.test.ts`

##### Scenario S-DST-013: Distributing a parcel to a family that already received it is refused

**Given** an authenticated `ADMIN` user
**And** a project `PR1` with an active parcel aid for template `P1`
**And** a family `F1` that already has a `family_received_parcels` row for `P1` in `PR1`
**When** the user submits `POST /api/distributions/parcels` with `projectId = PR1`, `familyId = F1`, and `parcelTemplateIds = [P1]`
**Then** the response is `400` with the message `This family has already received a selected parcel for this project`
**And** no distribution is created
**And** no inventory stock is decremented

**Traceability:** FR-DST-028  
**Tests:** `tests/modules/distribution/parcel-distributions/create-duplicate-receipt.test.ts`

##### Scenario S-DST-014: Distributing a parcel that is not part of the selected project is refused

**Given** an authenticated `ADMIN` user
**And** a project `PR1`
**And** a parcel template `P2` that is not part of `PR1`'s parcel aids
**When** the user submits `POST /api/distributions/parcels` with `projectId = PR1` and `parcelTemplateIds = [P2]`
**Then** the response is `400` with the message `This parcel is not part of the selected project`
**And** no distribution is created

**Traceability:** FR-DST-026  
**Tests:** `tests/modules/distribution/parcel-distributions/create-parcel-not-in-project.test.ts`

##### Scenario S-DST-015: Distributing a parcel whose project parcel aid is not active is refused

**Given** an authenticated `ADMIN` user
**And** a project `PR1` with a parcel aid for template `P1` whose `status = CANCELLED`
**When** the user submits `POST /api/distributions/parcels` with `projectId = PR1` and `parcelTemplateIds = [P1]`
**Then** the response is `400` with the message `A selected parcel is not active`
**And** no distribution is created

**Traceability:** FR-DST-027  
**Tests:** `tests/modules/distribution/parcel-distributions/create-inactive-aid.test.ts`

##### Scenario S-DST-016: Distributing a parcel with no allocatable stock is refused

**Given** an authenticated `ADMIN` user
**And** a project `PR1` with an active parcel aid for template `P1`
**And** no allocation of `P1` in `PR1` has `availableQuantity > 0` with matching inventory stock
**When** the user submits `POST /api/distributions/parcels` with `projectId = PR1` and `parcelTemplateIds = [P1]`
**Then** the response is `400` with the message `Insufficient stock for selected parcel`
**And** no distribution is created
**And** no inventory stock is decremented

**Traceability:** FR-DST-027  
**Tests:** `tests/modules/distribution/parcel-distributions/create-insufficient-stock.test.ts`

##### Scenario S-DST-017: Distributing multiple parcels creates one distribution with a receipt per template

**Given** an authenticated `ADMIN` user
**And** a project `PR1` with active parcel aids for templates `P1` and `P2`
**And** a family `F1` that has not received either `P1` or `P2` for `PR1`
**When** the user submits `POST /api/distributions/parcels` with `projectId = PR1`, `familyId = F1`, and `parcelTemplateIds = [P1, P2]`
**Then** the response is `201`
**And** a single `distributions` row is created
**And** two `family_received_parcels` rows are created, one for `P1` and one for `P2`
**And** each `P1` and `P2` inventory stock is decremented by 1
**And** each `P1` and `P2` project parcel allocation is decremented by 1
**And** each `P1` and `P2` project parcel status is recalculated
**And** the project status is recalculated from the project parcel statuses
**And** an audit row with `action = DISTRIBUTE` and `entityType = PARCEL_DISTRIBUTION` is written with `oldValues` and `newValues` capturing the project status, project parcels, and inventory stocks before and after

**Traceability:** FR-DST-023, FR-DST-024, FR-DST-025, FR-DST-030  
**Tests:** `tests/modules/distribution/parcel-distributions/create-multi-parcel.test.ts`

##### Scenario S-DST-018: Distributing parcels from multiple inventories creates one inventory transaction per inventory

**Given** an authenticated `ADMIN` user
**And** a project `PR1` with active parcel aids for templates `P1` and `P2`
**And** `P1` is allocated from inventory `I1` and `P2` is allocated from inventory `I2`
**When** the user submits `POST /api/distributions/parcels` with `projectId = PR1` and `parcelTemplateIds = [P1, P2]`
**Then** the response is `201`
**And** an `inventory_transactions` row of type `DISTRIBUTION` is created for `I1` with a parcel line for `P1`
**And** an `inventory_transactions` row of type `DISTRIBUTION` is created for `I2` with a parcel line for `P2`
**And** `I1`'s `P1` stock is decremented by 1
**And** `I2`'s `P2` stock is decremented by 1

**Traceability:** FR-DST-024, FR-DST-025  
**Tests:** `tests/modules/distribution/parcel-distributions/create-multi-inventory.test.ts`

##### Scenario S-DST-019: A branch manager tries to distribute parcels to a family outside their branch

**Given** an authenticated `BRANCH_MANAGER` whose `branchId` is `B1`
**And** a family `F1` whose `branchId` is `B2`
**When** the user submits `POST /api/distributions/parcels` with `familyId = F1` and a valid project and parcel template
**Then** the response is `403` with the message `You can only distribute to families in your branch`
**And** no distribution is created

**Traceability:** FR-DST-026  
**Tests:** `tests/modules/distribution/parcel-distributions/create-branch-forbidden.test.ts`

##### Scenario S-DST-020: Distributing parcels locks the distribution rows before reading stock

**Given** an authenticated `ADMIN` user
**And** a project `PR1` with an active parcel aid for template `P1`
**And** a family `F1` in branch `B1` that has not received `P1` for `PR1`
**When** the user submits `POST /api/distributions/parcels` with `projectId = PR1`, `familyId = F1`, and `parcelTemplateIds = [P1]`
**Then** the distribution transaction executes with `SELECT … FOR UPDATE` on the project's parcel aid rows, the project's allocation rows for the selected templates, the inventory parcel stock rows for the selected templates and the family's branch, and the family's existing receipt rows
**And** the pre-distribution state of the project status, project parcels, and inventory stock is captured for the audit row
**And** a `distributions` row is created with `familyId = F1`, `branchId = B1`, `projectId = PR1`, and `distributedById = acting user`
**And** a `family_received_parcels` row is created for `P1`
**And** an `inventory_transactions` row of type `DISTRIBUTION` is created for the source inventory with a parcel line for `P1`
**And** the inventory's `P1` stock is decremented by 1
**And** the project parcel allocation is decremented by 1
**And** the project parcel status is recalculated
**And** the project status is recalculated from the project parcel statuses
**And** an audit row with `action = DISTRIBUTE`, `entityType = PARCEL_DISTRIBUTION`, and `projectId = PR1` is written with `oldValues` and `newValues`

**Traceability:** FR-DST-023, FR-DST-024, FR-DST-025, FR-DST-029, FR-DST-030  
**Tests:** `tests/modules/distribution/parcel-distributions/create-locking.test.ts`

---

## 3.8.2 Scenarios for complex flows (Given/When/Then)

| Scenario | Parent story | Summary |
|---|---|---|
| S-DST-001 | US-DST-001 | Finance manager lists distributions and sees only monetary ones |
| S-DST-002 | US-DST-001 | Inventory manager lists distributions and sees only parcel ones |
| S-DST-003 | US-DST-001 | Family principal lists distributions and sees only those that involve their family |
| S-DST-004 | US-DST-001 | User filters cannot widen the actor's authorization scope |
| S-DST-005 | US-DST-002 | A finance manager tries to read a parcel-only distribution |
| S-DST-006 | US-DST-002 | A branch manager reads a distribution from another branch |
| S-DST-007 | US-DST-003 | Distributing a monetary aid marks the aid as completed when the target is reached |
| S-DST-008 | US-DST-003 | Distributing a monetary aid with insufficient project fund balance is refused |
| S-DST-009 | US-DST-003 | Distributing a monetary aid with insufficient bank balance is refused |
| S-DST-010 | US-DST-003 | Distributing a monetary aid to a family that already received it is refused |
| S-DST-011 | US-DST-003 | A branch manager tries to distribute a monetary aid to a family outside their branch |
| S-DST-012 | US-DST-003 | Distributing a monetary aid locks the account, project, fund, and aid rows before reading balances |
| S-DST-013 | US-DST-004 | Distributing a parcel to a family that already received it is refused |
| S-DST-014 | US-DST-004 | Distributing a parcel that is not part of the selected project is refused |
| S-DST-015 | US-DST-004 | Distributing a parcel whose project parcel aid is not active is refused |
| S-DST-016 | US-DST-004 | Distributing a parcel with no allocatable stock is refused |
| S-DST-017 | US-DST-004 | Distributing multiple parcels creates one distribution with a receipt per template |
| S-DST-018 | US-DST-004 | Distributing parcels from multiple inventories creates one inventory transaction per inventory |
| S-DST-019 | US-DST-004 | A branch manager tries to distribute parcels to a family outside their branch |
| S-DST-020 | US-DST-004 | Distributing parcels locks the distribution rows before reading stock |

---

## 3.8.3 Traceability Table (FR-ID ↔ story ↔ endpoint ↔ test)

| FR-ID | Story | Endpoints | Tests |
|---|---|---|---|
| FR-DST-001 | US-DST-001 | `GET /api/distributions` | `tests/modules/distribution/distributions/list.test.ts` |
| FR-DST-002 | US-DST-001 | `GET /api/distributions` | `tests/modules/distribution/distributions/list.test.ts`, `tests/modules/distribution/distributions/list-finance-scoping.test.ts` |
| FR-DST-003 | US-DST-001 | `GET /api/distributions` | `tests/modules/distribution/distributions/list.test.ts`, `tests/modules/distribution/distributions/list-inventory-scoping.test.ts` |
| FR-DST-004 | US-DST-001 | `GET /api/distributions` | `tests/modules/distribution/distributions/list.test.ts` |
| FR-DST-005 | US-DST-001 | `GET /api/distributions` | `tests/modules/distribution/distributions/list.test.ts`, `tests/modules/distribution/distributions/list-filter-cannot-widen.test.ts` |
| FR-DST-006 | US-DST-001 | `GET /api/distributions` | `tests/modules/distribution/distributions/list.test.ts`, `tests/modules/distribution/distributions/list-family-scoping.test.ts` |
| FR-DST-007 | US-DST-001 | `GET /api/distributions` | `tests/modules/distribution/distributions/list.test.ts` |
| FR-DST-008 | US-DST-001 | `GET /api/distributions` | `tests/modules/distribution/distributions/list.test.ts`, `tests/modules/distribution/distributions/list-family-scoping.test.ts` |
| FR-DST-009 | US-DST-002 | `GET /api/distributions/{distributionId}` | `tests/modules/distribution/distributions/get.test.ts` |
| FR-DST-010 | US-DST-002 | `GET /api/distributions/{distributionId}` | `tests/modules/distribution/distributions/get.test.ts`, `tests/modules/distribution/distributions/get-finance-forbidden.test.ts` |
| FR-DST-011 | US-DST-002 | `GET /api/distributions/{distributionId}` | `tests/modules/distribution/distributions/get.test.ts`, `tests/modules/distribution/distributions/get-branch-forbidden.test.ts` |
| FR-DST-012 | US-DST-002 | `GET /api/distributions/{distributionId}` | `tests/modules/distribution/distributions/get.test.ts` |
| FR-DST-013 | US-DST-003 | `POST /api/distributions/monetary` | `tests/modules/distribution/monetary-distributions/create.test.ts` |
| FR-DST-014 | US-DST-003 | `POST /api/distributions/monetary` | `tests/modules/distribution/monetary-distributions/create.test.ts`, `tests/modules/distribution/monetary-distributions/create-locking.test.ts` |
| FR-DST-015 | US-DST-003 | `POST /api/distributions/monetary` | `tests/modules/distribution/monetary-distributions/create.test.ts`, `tests/modules/distribution/monetary-distributions/create-locking.test.ts` |
| FR-DST-016 | US-DST-003 | `POST /api/distributions/monetary` | `tests/modules/distribution/monetary-distributions/create.test.ts`, `tests/modules/distribution/monetary-distributions/create-branch-forbidden.test.ts` |
| FR-DST-017 | US-DST-003 | `POST /api/distributions/monetary` | `tests/modules/distribution/monetary-distributions/create.test.ts`, `tests/modules/distribution/monetary-distributions/create-completes-aid.test.ts` |
| FR-DST-018 | US-DST-003 | `POST /api/distributions/monetary` | `tests/modules/distribution/monetary-distributions/create.test.ts`, `tests/modules/distribution/monetary-distributions/create-locking.test.ts` |
| FR-DST-019 | US-DST-003 | `POST /api/distributions/monetary` | `tests/modules/distribution/monetary-distributions/create.test.ts`, `tests/modules/distribution/monetary-distributions/create-locking.test.ts` |
| FR-DST-020 | US-DST-003 | `POST /api/distributions/monetary` | `tests/modules/distribution/monetary-distributions/create.test.ts`, `tests/modules/distribution/monetary-distributions/create-duplicate-receipt.test.ts` |
| FR-DST-021 | US-DST-003 | `POST /api/distributions/monetary` | `tests/modules/distribution/monetary-distributions/create.test.ts`, `tests/modules/distribution/monetary-distributions/create-insufficient-fund.test.ts` |
| FR-DST-022 | US-DST-003 | `POST /api/distributions/monetary` | `tests/modules/distribution/monetary-distributions/create.test.ts`, `tests/modules/distribution/monetary-distributions/create-insufficient-bank.test.ts` |
| FR-DST-023 | US-DST-004 | `POST /api/distributions/parcels` | `tests/modules/distribution/parcel-distributions/create.test.ts`, `tests/modules/distribution/parcel-distributions/create-multi-parcel.test.ts`, `tests/modules/distribution/parcel-distributions/create-locking.test.ts` |
| FR-DST-024 | US-DST-004 | `POST /api/distributions/parcels` | `tests/modules/distribution/parcel-distributions/create.test.ts`, `tests/modules/distribution/parcel-distributions/create-multi-parcel.test.ts`, `tests/modules/distribution/parcel-distributions/create-multi-inventory.test.ts`, `tests/modules/distribution/parcel-distributions/create-locking.test.ts` |
| FR-DST-025 | US-DST-004 | `POST /api/distributions/parcels` | `tests/modules/distribution/parcel-distributions/create.test.ts`, `tests/modules/distribution/parcel-distributions/create-multi-parcel.test.ts`, `tests/modules/distribution/parcel-distributions/create-multi-inventory.test.ts`, `tests/modules/distribution/parcel-distributions/create-locking.test.ts` |
| FR-DST-026 | US-DST-004 | `POST /api/distributions/parcels` | `tests/modules/distribution/parcel-distributions/create.test.ts`, `tests/modules/distribution/parcel-distributions/create-parcel-not-in-project.test.ts`, `tests/modules/distribution/parcel-distributions/create-branch-forbidden.test.ts` |
| FR-DST-027 | US-DST-004 | `POST /api/distributions/parcels` | `tests/modules/distribution/parcel-distributions/create.test.ts`, `tests/modules/distribution/parcel-distributions/create-inactive-aid.test.ts`, `tests/modules/distribution/parcel-distributions/create-insufficient-stock.test.ts` |
| FR-DST-028 | US-DST-004 | `POST /api/distributions/parcels` | `tests/modules/distribution/parcel-distributions/create.test.ts`, `tests/modules/distribution/parcel-distributions/create-duplicate-receipt.test.ts` |
| FR-DST-029 | US-DST-004 | `POST /api/distributions/parcels` | `tests/modules/distribution/parcel-distributions/create.test.ts`, `tests/modules/distribution/parcel-distributions/create-locking.test.ts` |
| FR-DST-030 | US-DST-004 | `POST /api/distributions/parcels` | `tests/modules/distribution/parcel-distributions/create.test.ts`, `tests/modules/distribution/parcel-distributions/create-multi-parcel.test.ts`, `tests/modules/distribution/parcel-distributions/create-locking.test.ts` |
| FR-DST-031 | US-DST-004 | `POST /api/distributions/parcels` | `tests/modules/distribution/parcel-distributions/create.test.ts` |
| FR-DST-032 | US-DST-004 | `POST /api/distributions/parcels` | `tests/modules/distribution/parcel-distributions/create.test.ts` |
| FR-DST-033 | US-DST-001 | `GET /api/distributions` | `tests/modules/distribution/distributions/list.test.ts` |
| FR-DST-034 | US-DST-001 | `GET /api/distributions` | `tests/modules/distribution/distributions/list.test.ts` |
| FR-DST-035 | US-DST-001 | `GET /api/distributions` | `tests/modules/distribution/distributions/list.test.ts` |
| FR-DST-036 | US-DST-002 | `GET /api/distributions/{distributionId}` | `tests/modules/distribution/distributions/get.test.ts` |
| FR-DST-037 | US-DST-003 | `POST /api/distributions/monetary` | `tests/modules/distribution/monetary-distributions/create.test.ts` |
| FR-DST-038 | US-DST-004 | `POST /api/distributions/parcels` | `tests/modules/distribution/parcel-distributions/create.test.ts` |

---

## 3.8.4 Functional Requirements (reference list)

| FR-ID | Requirement |
|---|---|
| FR-DST-001 | The system shall list distributions with pagination (`page` default 1, `limit` default 20, maximum 100) to the principals and staff roles permitted by the authorization scope, with the caller's authorization scope intersected with any user-supplied filters. |
| FR-DST-002 | The system shall restrict `GET /api/distributions` for a `FINANCE_MANAGER` to distributions that have at least one monetary receipt. |
| FR-DST-003 | The system shall restrict `GET /api/distributions` for an `INVENTORY_MANAGER` to distributions that have at least one parcel receipt. |
| FR-DST-004 | The system shall restrict `GET /api/distributions` for a `BRANCH_MANAGER` to distributions whose `branch_id` matches the caller's branch, and shall return `403` with the message `Forbidden` when the caller has no assigned branch. |
| FR-DST-005 | The system shall restrict `GET /api/distributions` for a `DISTRIBUTOR` to distributions whose `distributed_by_id` matches the caller's id. |
| FR-DST-006 | The system shall restrict `GET /api/distributions` for a `PROJECT_MANAGER` to distributions whose project's `project_manager_id` matches the caller's id. |
| FR-DST-007 | The system shall restrict `GET /api/distributions` for a family principal to distributions where the caller's family appears in either a `family_received_parcels` or a `family_received_monetaries` row. |
| FR-DST-008 | The system shall scope the nested parcel and monetary receipts returned in `GET /api/distributions` for a family principal to the caller's family id. |
| FR-DST-009 | The system shall return a single distribution to `ADMIN`, or to a principal whose authorization scope matches the distribution, or `404` with the message `Distribution record not found` when no such distribution exists, or `403` with the message `Forbidden` when the distribution exists but the caller's scope does not match. |
| FR-DST-010 | The system shall restrict `GET /api/distributions/{distributionId}` for a `FINANCE_MANAGER` to distributions that have at least one monetary receipt, returning `403` otherwise. |
| FR-DST-011 | The system shall restrict `GET /api/distributions/{distributionId}` for a `BRANCH_MANAGER` to distributions whose `branch_id` matches the caller's branch, returning `403` otherwise, and `403` when the caller has no assigned branch. |
| FR-DST-012 | The system shall restrict `GET /api/distributions/{distributionId}` for a family principal to distributions where the caller's family appears in either a parcel or a monetary receipt, returning `403` otherwise. |
| FR-DST-013 | The system shall allow `ADMIN`, `FINANCE_MANAGER`, `BRANCH_MANAGER`, and `DISTRIBUTOR` to create a monetary distribution via `POST /api/distributions/monetary` and shall post it in a single database transaction that creates a `distributions` row, a `family_received_monetaries` row, a `project_expenses` row of category `DIRECT_AID` linked to the receipt, a `PROJECT_EXPENSE` financial transaction linked to the fund and the source account, touches the fund, and writes an audit row with `action = DISTRIBUTE` and `entityType = MONETARY_DISTRIBUTION`. |
| FR-DST-014 | The system shall create the `project_expenses` row with `family_received_monetary_id` set to the receipt id, and the `financial_transactions` row with `project_expense_id` set to the expense id, `project_fund_id` set to the fund id, `source_account_id` set to the financial account id, `currency` set to the account currency, and `amount` set to the aid amount. |
| FR-DST-015 | The system shall write the monetary distribution audit row with `oldValues` and `newValues` capturing the project fund balance, total received, total spent, the financial account balance, total received, total spent, the aid status, the distribution, the receipt, the expense, and the financial transaction before and after the posting. |
| FR-DST-016 | The system shall reject a monetary distribution when the caller is a `BRANCH_MANAGER` or `DISTRIBUTOR` whose `branchId` does not match the family's `branchId` (or when the caller has no branch), returning `403` with the message `You can only distribute to families in your branch`. |
| FR-DST-017 | The system shall update the project monetary aid's `status` to `COMPLETED` when the number of `family_received_monetaries` rows for the aid reaches `target_quantity`, and shall write an audit row with `action = UPDATE` and `entityType = PROJECT_MONETARY_AID`. |
| FR-DST-018 | The system shall lock the financial account, the project, the project fund, and the project monetary aid rows with `SELECT … FOR UPDATE` before reading balances, and shall re-read the aid's `status`, the project's `status`, and the account's `isActive` and `currency` from the committed state after locking. |
| FR-DST-019 | The system shall reject a monetary distribution when the aid's `status` is not `ACTIVE`, when the project's `status` is not `ACTIVE`, when the financial account's `isActive` is `false`, when the aid has no currency or the account's currency differs from the aid's currency, when no `project_funds` row exists for the project and account, when the family has already received the aid, or when either the fund's allocated balance or the account's balance is less than the aid amount, returning the corresponding `400` message. |
| FR-DST-020 | The system shall reject a monetary distribution when the family has already received the aid, returning `400` with the message `Family has already received this monetary aid`. |
| FR-DST-021 | The system shall reject a monetary distribution when the project fund's `allocatedBalance` is less than the aid amount, returning `400` with the message `Insufficient funds in Project Fund`. |
| FR-DST-022 | The system shall reject a monetary distribution when the financial account's `balance` is less than the aid amount, returning `400` with the message `Insufficient funds in Financial Account`. |
| FR-DST-023 | The system shall allow `ADMIN`, `BRANCH_MANAGER`, and `DISTRIBUTOR` to create a parcel distribution via `POST /api/distributions/parcels` and shall post it in a single database transaction that creates a `distributions` row, a `family_received_parcels` row per selected template, an `inventory_transactions` row of type `DISTRIBUTION` per source inventory with the selected parcel lines, decrements the inventory's parcel stock per selected template, decrements the project parcel allocation per selected template, recalculates the project parcel status, recalculates the project status, and writes an audit row with `action = DISTRIBUTE` and `entityType = PARCEL_DISTRIBUTION`. |
| FR-DST-024 | The system shall group the selected parcel templates by the source inventory of their allocation and create one `inventory_transactions` row of type `DISTRIBUTION` per source inventory with the selected parcel lines for that inventory. |
| FR-DST-025 | The system shall decrement the inventory parcel stock and the project parcel allocation by 1 for each selected parcel template, and shall reject the transaction when either decrement affects zero rows. |
| FR-DST-026 | The system shall reject a parcel distribution when the caller is a `BRANCH_MANAGER` or `DISTRIBUTOR` whose `branchId` does not match the family's `branchId` (`403`, message `You can only distribute to families in your branch`), when the family does not exist (`404`, `Family not found`), when the project does not exist (`404`, `Project not found`), when the project's `status` is not `ACTIVE` (`400`, `Only active projects can distribute parcels`), or when a selected parcel template is not part of the project's parcel aids (`400`, `This parcel is not part of the selected project`). |
| FR-DST-027 | The system shall reject a parcel distribution when a selected project parcel's `status` is not `ACTIVE` (`400`, `A selected parcel is not active`) or when a selected project parcel has no allocation with `availableQuantity > 0` and matching inventory stock (`400`, `Insufficient stock for selected parcel`). |
| FR-DST-028 | The system shall reject a parcel distribution when the family has already received a selected parcel for the project, returning `400` with the message `This family has already received a selected parcel for this project`. |
| FR-DST-029 | The system shall lock the project's parcel aids, the project's allocations, the inventory parcel stock rows, and the family's existing receipt rows with `SELECT … FOR UPDATE` before reading stock, and shall capture the pre-distribution project status, project parcels, and inventory stocks for the audit row. |
| FR-DST-030 | The system shall recalculate each project parcel's status and the project's status from the parcel statuses after the distribution, and shall write the audit row with `oldValues` and `newValues` capturing the project status, project parcels, and inventory stocks before and after. |
| FR-DST-031 | The system shall reject a parcel distribution when the `parcelTemplateIds` array contains duplicate ids, returning `400` with a validation error on the `parcelTemplateIds` field and the message `Duplicate parcel templates are not allowed`. |
| FR-DST-032 | The system shall reject a parcel distribution when the `parcelTemplateIds` array is empty, returning `400` with a validation error on the `parcelTemplateIds` field and the message `At least one parcel must be selected`. |
| FR-DST-033 | The system shall validate the `type` filter on `GET /api/distributions` as `MONETARY` or `PARCEL`, and the `projectId`, `distributorId`, `branchId`, `familyId` filters as positive integer strings. |
| FR-DST-034 | The system shall filter `GET /api/distributions` by `distributedAt >= startDate` and/or `distributedAt <= endDate` when the corresponding query parameters are supplied. |
| FR-DST-035 | The system shall validate the `limit` filter on `GET /api/distributions` as not exceeding 100. |
| FR-DST-036 | The system shall return `403` with the message `Forbidden` when the distribution exists but the caller's authorization scope does not match, and `404` with the message `Distribution record not found` when no distribution exists for the id. |
| FR-DST-037 | The system shall not widen the caller's authorization scope with user-supplied filters on `GET /api/distributions`: the query filter is intersected with the caller's authorization scope, so a filter that points outside the scope produces an empty result rather than a `403` or an unfiltered result. |
| FR-DST-038 | The system shall reject `POST /api/distributions/monetary` when the caller is not `ADMIN`, `FINANCE_MANAGER`, `BRANCH_MANAGER`, or `DISTRIBUTOR`, and `POST /api/distributions/parcels` when the caller is not `ADMIN`, `BRANCH_MANAGER`, or `DISTRIBUTOR`, returning `403`. |

---

## 3.8.5 Known gaps and notes

- **`getById` returns `403` vs `404`:** the `getById` handler looks up the distribution with the caller's authorization scope applied and the family id (for family principals). If the scoped lookup returns a row, the distribution is returned. If the scoped lookup returns nothing, the handler then checks `distributionRepository.exists(id)`: if the distribution does not exist at all, it returns `404` with `Distribution record not found`; if the distribution exists but the scoped lookup missed it, it returns `403` with `Forbidden`. This is captured in FR-DST-036 and US-DST-002 AC14. Tests should verify both the `403` case (distribution exists but out of scope) and the `404` case (distribution does not exist).
- **Family principal response scoping on `getById`:** the `getById` handler passes `familyId` to `distributionRepository.findById` when the caller is a family principal. The response therefore contains only the receipt rows that involve the caller's family. This is captured in US-DST-002 AC12. Tests should verify that a family principal's response contains only their own receipts even if the distribution has receipts for other families.
- **Family principal response scoping on `list`:** the `list` handler computes `getResponseFamilyId(query, actor)` which returns the caller's family id for family principals and the `query.familyId` (if supplied) for staff. The `familyId` is passed to `distributionRepository.findMany` and scopes the nested receipt rows in each item. This is captured in US-DST-001 AC16. Tests should verify the nested receipts in list items are scoped to the caller's family.
- **`ADMIN` and `PROJECT_MANAGER` scope on `getById`:** the `getById` handler's `getAuthorizationScope(actor)` returns `{}` for `ADMIN` and `{ project: { projectManagerId: parseId(actor.sub) } }` for `PROJECT_MANAGER`. The `PROJECT_MANAGER` case restricts `getById` to distributions whose project's `projectManagerId` matches the caller. This is captured in US-DST-002 AC10 and AC11.
- **`INVENTORY_MANAGER` and `FINANCE_MANAGER` scope on `getById`:** the `getById` handler's `getAuthorizationScope` restricts `FINANCE_MANAGER` to distributions that have at least one monetary receipt and `INVENTORY_MANAGER` to distributions that have at least one parcel receipt. A `FINANCE_MANAGER` trying to read a parcel-only distribution gets `403`. This is captured in US-DST-002 AC2, AC3, AC4, AC5 and scenarios S-DST-005 and S-DST-006.
- **`DISTRIBUTOR` scope on `getById`:** the `DISTRIBUTOR` case restricts `getById` to distributions whose `distributedById` matches the caller's id. This is captured in US-DST-002 AC8 and AC9.
- **`PROJECT_MANAGER` and `BRANCH_MANAGER` route access on `POST /api/distributions/monetary`:** the API specification lists `ADMIN`, `FINANCE_MANAGER`, `BRANCH_MANAGER`, and `DISTRIBUTOR` for this route. The `PROJECT_MANAGER` is not on the list, so route-level `authorize` rejects it with `403`. US-DST-003 AC17 captures this.
- **`INVENTORY_MANAGER` route access on `POST /api/distributions/parcels`:** the API specification lists `ADMIN`, `BRANCH_MANAGER`, and `DISTRIBUTOR` for this route. The `INVENTORY_MANAGER` is not on the list. US-DST-004 AC16 captures this.
- **`findExistingReceipt` for parcel distributions:** the service calls `parcelDistributionRepository.findExistingReceipt(familyId, projectId, projectParcel.id, tx)` inside the loop for each selected parcel template. The repository is expected to check for an existing `family_received_parcels` row for the `(familyId, projectId, projectParcelId)` tuple. The exact query is in the repository; the story US-DST-004 AC11 captures the observable behaviour.
- **`findExistingReceipt` for monetary distributions:** the service calls `monetaryDistributionRepository.findExistingReceipt(familyId, aidId, tx)` inside the locked section, and the unique constraint `(familyId, projectMonetaryAidId)` on `family_received_monetaries` enforces the same uniqueness at the database level. The service returns `400` with `Family has already received this monetary aid` when the receipt exists. US-DST-003 AC13 captures this.
- **`currency` check on monetary distributions:** the service checks `!aid.currency || account.currency !== aid.currency` and throws `400` with `Financial account currency must match the monetary aid currency`. The `aid.currency` column is nullable, so an aid with `currency = NULL` cannot be distributed. US-DST-003 AC12 captures this.
- **`family_received_monetaries` unique constraint and `project_expenses.family_received_monetary_id`:** the `family_received_monetaries` table has a unique constraint `(familyId, projectMonetaryAidId)` and the `project_expenses` table has a unique nullable column `family_received_monetary_id`. The distribution flow creates one `family_received_monetaries` row and one `project_expenses` row per distribution, linked by `family_received_monetary_id`. This is captured in FR-DST-014.
- **`PARCEL_DISTRIBUTION` inventory transaction:** the inventory transaction is created with `transactionType = DISTRIBUTION`, `sourceInventoryId`, `projectId`, and `distributionId`. The story US-DST-004 AC2 captures this and S-DST-018 verifies the per-inventory transaction creation.
- **Project status recalculation after parcel distribution:** the service evaluates the project status from the project parcel statuses using `evaluateProjectStatus(parcelStatuses.map(parcel => parcel.status))`. The exact rule is in the repository; the story US-DST-004 AC2 states the project status is recalculated from its parcel statuses. Tests should verify the project status reflects the recalculated value but should not assume a specific rule beyond the repository's behaviour.
- **`oldInventoryStocks` capture:** the service captures the pre-distribution inventory stock rows for each selected template and passes them as `oldValues.inventoryStocks` in the audit row. The post-distribution stocks are captured via `findInventoryStocks` and passed as `newValues.inventoryStocks`. US-DST-004 AC2 and S-DST-020 capture this.
- **`projectParcels` capture on audit:** the service captures `oldProjectParcels` for each selected template before the distribution and `newProjectParcels` (all project parcels) after the distribution. This is captured in US-DST-004 AC2 and S-DST-020.
- **Route shadowing on `POST /api/distributions/monetary` and `POST /api/distributions/parcels`:** the API specification lists these as separate mounts (`distribution/monetary-distributions` and `distribution/parcel-distributions`). They share the `/api/distributions` mount with the list and get endpoints. Tests should verify the routes resolve to the correct handler and that `POST /api/distributions/monetary` is not shadowed by `POST /api/distributions`.
- **Missing `notes` validation on parcel distribution:** the `createParcelDistributionSchema` allows `notes` up to 5000 characters. The service forwards `notes` when `data.notes !== undefined`. The `notes` field is not tested for the `null` case; the schema does not allow `null`, so the service will never receive `notes: null` through the HTTP layer. US-DST-004 AC15 captures the maximum length check.

---

## Change log

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-14 | — | Initial distribution module functional requirements. Six stories, twenty scenarios, thirty-eight FRs covering distribution listing and detail with per-role and family authorization scoping, monetary distribution creation with fund and account balance locking and aid completion, and parcel distribution creation with inventory stock and project allocation decrements and project status recalculation. |