# Financial: Functional Requirements

**Module:** `src/modules/financial/`  
**Submodules:** `accounts`, `expenses`, `transactions`  
**Endpoints covered:** 13 (see `docs/API-specification.md`)  
**Authorization reference:** `docs/authorization.md` §4.10  
**Stories:** 14 · **Scenarios:** 22 · **FRs:** 56

---

## 3.10.1 User Stories (with acceptance criteria)

### Financial accounts (`/api/financial/accounts`)

#### US-FIN-001: Admin or finance manager lists financial accounts

**As an** `ADMIN` or `FINANCE_MANAGER` user
**I want** to list financial accounts with search and pagination
**So that** I can browse the accounts and their balances

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `FINANCE_MANAGER` user, when the user submits `GET /api/financial/accounts` with no query parameters, then the response is `200` with `data` containing up to 20 accounts each with `balance`, `totalReceived`, and `totalSpent` fields, and `meta` containing `{ page: 1, limit: 20, total, totalPages }`.
- AC2: Given the `search` query parameter, when the user submits `GET /api/financial/accounts?search=main`, then `data` contains only accounts whose searchable fields match `main` and `meta.total` reflects the filtered count.
- AC3: Given a `search` shorter than 1 character or longer than 255 characters, when the request is validated, then the response is `400` with a validation error on the `search` field.
- AC4: Given a `page` and `limit` in the query, when the user submits `GET /api/financial/accounts?page=2&limit=10`, then `data` contains the second page of up to 10 accounts and `meta.page` is `2`.
- AC5: Given a `limit` greater than 100, when the request is validated, then the response is `400` with a validation error on the `limit` field.
- AC6: Given a non-`ADMIN`, non-`FINANCE_MANAGER` authenticated staff user, when the user submits `GET /api/financial/accounts`, then the response is `403`.
- AC7: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-FIN-001, FR-FIN-002  
**Endpoints:** `GET /api/financial/accounts`  
**Tests:** `tests/modules/financial/accounts/list.test.ts`

---

#### US-FIN-002: Admin or finance manager reads a single financial account

**As an** `ADMIN` or `FINANCE_MANAGER` user
**I want** to read a single financial account
**So that** I can view its balance and totals

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `FINANCE_MANAGER` user and an existing account id, when the user submits `GET /api/financial/accounts/{accountId}`, then the response is `200` with the account record including `balance`, `totalReceived`, and `totalSpent`.
- AC2: Given an `{accountId}` that does not correspond to any account, when the request is processed, then the response is `404` with the message `Financial Account not found`.
- AC3: Given an `{accountId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `accountId` parameter.
- AC4: Given a non-`ADMIN`, non-`FINANCE_MANAGER` authenticated staff user, when the user submits `GET /api/financial/accounts/{accountId}`, then the response is `403`.
- AC5: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-FIN-003  
**Endpoints:** `GET /api/financial/accounts/{accountId}`  
**Tests:** `tests/modules/financial/accounts/get.test.ts`

---

#### US-FIN-003: Admin or finance manager creates a financial account

**As an** `ADMIN` or `FINANCE_MANAGER` user
**I want** to create a financial account
**So that** donations, expenses, transfers, allocations, adjustments, project funds, and salary payments can be linked to it

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `FINANCE_MANAGER` user and a valid payload (`name`, optional `currency` defaulting to `"USD"`, optional `description`), when the user submits `POST /api/financial/accounts`, then the response is `201` with the created account including `balance = 0`, `totalReceived = 0`, `totalSpent = 0`, and `isActive = true`.
- AC2: Given a successful creation, when the response is returned, then an audit row with `action = CREATE` and `entityType = FINANCIAL_ACCOUNT` is written in the same transaction.
- AC3: Given a `(name, currency)` pair that already exists on another account, when the request is processed, then the response is `409` with the message `A financial account with this name and currency already exists` and no account is created.
- AC4: Given a `currency` that is not one of `ILS`, `USD`, `JOD`, when the request is validated, then the response is `400` with a validation error on the `currency` field.
- AC5: Given a `name` shorter than 1 character or longer than 255 characters, when the request is validated, then the response is `400` with a validation error on the `name` field.
- AC6: Given a `description` longer than 5000 characters, when the request is validated, then the response is `400` with a validation error on the `description` field.
- AC7: Given a `currency` omitted from the payload, when the creation succeeds, then `currency` defaults to `"USD"`.
- AC8: Given a non-`ADMIN`, non-`FINANCE_MANAGER` authenticated staff user, when the user submits `POST /api/financial/accounts`, then the response is `403`.
- AC9: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-FIN-004, FR-FIN-005, FR-FIN-006, FR-FIN-007  
**Endpoints:** `POST /api/financial/accounts`  
**Tests:** `tests/modules/financial/accounts/create.test.ts`

##### Scenario S-FIN-001: Creating a financial account with a duplicate name and currency is refused

**Given** an authenticated `ADMIN` user
**And** a financial account already exists with `name = "Main"` and `currency = "USD"`
**When** the user submits `POST /api/financial/accounts` with `name = "Main"` and `currency = "USD"`
**Then** the response is `409` with the message `A financial account with this name and currency already exists`
**And** no account is created
**And** no audit row is written

**Traceability:** FR-FIN-006  
**Tests:** `tests/modules/financial/accounts/create-duplicate.test.ts`

##### Scenario S-FIN-002: Creating a financial account with the same name but a different currency is allowed

**Given** an authenticated `ADMIN` user
**And** a financial account already exists with `name = "Main"` and `currency = "USD"`
**When** the user submits `POST /api/financial/accounts` with `name = "Main"` and `currency = "ILS"`
**Then** the response is `201` with the created account
**And** the new account has `name = "Main"` and `currency = "ILS"`

**Traceability:** FR-FIN-006
**Tests:** `tests/modules/financial/accounts/create-same-name-different-currency.test.ts`

---

#### US-FIN-004: Admin or finance manager updates a financial account

**As an** `ADMIN` or `FINANCE_MANAGER` user
**I want** to update a financial account's name, currency, or description
**So that** account metadata stays accurate

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `FINANCE_MANAGER` user and an existing account id, when the user submits `PATCH /api/financial/accounts/{accountId}` with at least one field (`name`, `currency`, `description`), then the response is `200` with the updated account including `balance`, `totalReceived`, and `totalSpent`.
- AC2: Given a successful update, when the response is returned, then an audit row with `action = UPDATE` and `entityType = FINANCIAL_ACCOUNT` is written in the same transaction, with `oldValues` containing the previous account record and `newValues` containing the updated account record.
- AC3: Given a `currency` change on an account that has any `financial_transactions` row or any `project_funds` row, when the request is processed, then the response is `400` with the message `An account's currency cannot be changed after it has project funds or financial transactions` and no update is persisted.
- AC4: Given a `currency` change on an account with no transactions and no project funds, when the request is processed, then the currency change is allowed.
- AC5: Given a `(name, currency)` pair that already exists on another account, when the request is processed, then the response is `409` with the message `A financial account with this name and currency already exists` and no update is persisted.
- AC6: Given an `{accountId}` that does not correspond to any account, when the request is processed, then the response is `404` with the message `Financial Account not found`.
- AC7: Given a payload that fails validation on any field (`name` shorter than 1 or longer than 255 characters, invalid `currency`, `description` longer than 5000 characters), when the request is validated, then the response is `400` with a validation error on the offending field.
- AC8: Given a non-`ADMIN`, non-`FINANCE_MANAGER` authenticated staff user, when the user submits `PATCH /api/financial/accounts/{accountId}`, then the response is `403`.
- AC9: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-FIN-008, FR-FIN-009, FR-FIN-010, FR-FIN-011  
**Endpoints:** `PATCH /api/financial/accounts/{accountId}`  
**Tests:** `tests/modules/financial/accounts/update.test.ts`

##### Scenario S-FIN-003: Changing the currency of an account that has transactions is refused

**Given** an authenticated `ADMIN` user
**And** a financial account `A1` with `currency = "USD"`
**And** `A1` has at least one `financial_transactions` row
**When** the user submits `PATCH /api/financial/accounts/{A1}` with `currency = "ILS"`
**Then** the response is `400` with the message `An account's currency cannot be changed after it has project funds or financial transactions`
**And** `A1`'s `currency` remains `"USD"`
**And** no audit row is written

**Traceability:** FR-FIN-010  
**Tests:** `tests/modules/financial/accounts/update-currency-with-transactions.test.ts`

##### Scenario S-FIN-004: Changing the currency of an account that has project funds is refused

**Given** an authenticated `ADMIN` user
**And** a financial account `A1` with `currency = "USD"`
**And** `A1` has at least one `project_funds` row
**When** the user submits `PATCH /api/financial/accounts/{A1}` with `currency = "ILS"`
**Then** the response is `400` with the message `An account's currency cannot be changed after it has project funds or financial transactions`
**And** `A1`'s `currency` remains `"USD"`
**And** no audit row is written

**Traceability:** FR-FIN-010  
**Tests:** `tests/modules/financial/accounts/update-currency-with-funds.test.ts`

---

#### US-FIN-005: Admin or finance manager deactivates a financial account

**As an** `ADMIN` or `FINANCE_MANAGER` user
**I want** to deactivate a financial account
**So that** it can no longer be used for new postings

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `FINANCE_MANAGER` user and an existing account id, when the user submits `DELETE /api/financial/accounts/{accountId}`, then the response is `200` with the account record and `isActive = false`.
- AC2: Given a successful deactivation, when the response is returned, then an audit row with `action = DEACTIVATE` and `entityType = FINANCIAL_ACCOUNT` is written in the same transaction, with `oldValues` containing the previous account record and `newValues` containing the updated account record.
- AC3: Given an already-inactive account, when the user submits `DELETE /api/financial/accounts/{accountId}`, then the response is `200`, the account's `isActive` remains `false`, and an audit row is written with `oldValues` and `newValues` both reflecting `isActive = false`.
- AC4: Given an `{accountId}` that does not correspond to any account, when the request is processed, then the response is `404` with the message `Financial Account not found`.
- AC5: Given a non-`ADMIN`, non-`FINANCE_MANAGER` authenticated staff user, when the user submits `DELETE /api/financial/accounts/{accountId}`, then the response is `403`.
- AC6: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-FIN-012, FR-FIN-013  
**Endpoints:** `DELETE /api/financial/accounts/{accountId}`  
**Tests:** `tests/modules/financial/accounts/deactivate.test.ts`

##### Scenario S-FIN-005: Deactivating a financial account is idempotent

**Given** an authenticated `ADMIN` user
**And** a financial account `A1` whose `isActive = true`
**When** the user submits `DELETE /api/financial/accounts/{A1}`
**Then** the response is `200`
**And** `A1`'s `isActive` becomes `false`
**And** an audit row with `action = DEACTIVATE` is written
**When** the user submits `DELETE /api/financial/accounts/{A1}` a second time
**Then** the response is `200`
**And** `A1`'s `isActive` remains `false`
**And** an audit row with `action = DEACTIVATE` is written with `oldValues` and `newValues` both reflecting `isActive = false`

**Traceability:** FR-FIN-013  
**Tests:** `tests/modules/financial/accounts/deactivate-idempotent.test.ts`

---

### Financial expenses (`/api/financial/expenses`)

#### US-FIN-006: Admin or finance manager lists financial expenses

**As an** `ADMIN` or `FINANCE_MANAGER` user
**I want** to list financial expenses with filters, sorting, and pagination
**So that** I can review operational spending

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `FINANCE_MANAGER` user, when the user submits `GET /api/financial/expenses` with no query parameters, then the response is `200` with `data` containing up to 20 expenses and `meta` containing `{ page: 1, limit: 20, total, totalPages }`.
- AC2: Given the `category` query parameter, when the user submits `GET /api/financial/expenses?category=RENT`, then `data` contains only expenses with that category.
- AC3: Given a `category` that is not one of the `ExpenseCategoryEnum` enum values (`RENT`, `UTILITIES`, `FUEL`, `MAINTENANCE`, `SALARIES`, `TRANSPORT`, `OFFICE_SUPPLIES`, `TRAINING`, `OTHER`), when the request is validated, then the response is `400` with a validation error on the `category` field.
- AC4: Given the `financialAccountId` query parameter, when the user submits `GET /api/financial/expenses?financialAccountId=1`, then `data` contains only expenses for that account.
- AC5: Given the `createdById` query parameter, when the user submits `GET /api/financial/expenses?createdById=1`, then `data` contains only expenses created by that user.
- AC6: Given the `currency` query parameter, when the user submits `GET /api/financial/expenses?currency=USD`, then `data` contains only expenses for accounts whose currency is `USD`.
- AC7: Given the `after` and/or `before` query parameters, when the user submits `GET /api/financial/expenses?after=2026-01-01&before=2026-12-31`, then `data` contains only expenses with `createdAt >= after` and `createdAt <= before`.
- AC8: Given an `after` date that is later than the `before` date, when the request is validated, then the response is `400` with a validation error on the `before` field and the message `Before date must be on or after after date`.
- AC9: Given a `sortBy` of `createdAt` or `amount` and a `sortOrder` of `asc` or `desc`, when the user submits the query, then `data` is sorted accordingly.
- AC10: Given a `sortBy` that is not `createdAt` or `amount`, or a `sortOrder` that is not `asc` or `desc`, when the request is validated, then the response is `400` with a validation error on the offending field.
- AC11: Given no `sortBy` or `sortOrder`, when the user submits the query, then `data` is sorted by `createdAt` descending.
- AC12: Given a `page` and `limit` in the query, when the user submits `GET /api/financial/expenses?page=2&limit=10`, then `data` contains the second page of up to 10 expenses and `meta.page` is `2`.
- AC13: Given a `limit` greater than 100, when the request is validated, then the response is `400` with a validation error on the `limit` field.
- AC14: Given a non-`ADMIN`, non-`FINANCE_MANAGER` authenticated staff user, when the user submits `GET /api/financial/expenses`, then the response is `403`.
- AC15: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-FIN-014, FR-FIN-015, FR-FIN-016, FR-FIN-017  
**Endpoints:** `GET /api/financial/expenses`  
**Tests:** `tests/modules/financial/expenses/list.test.ts`

##### Scenario S-FIN-006: Listing expenses with `after` later than `before` is refused

**Given** an authenticated `ADMIN` user
**When** the user submits `GET /api/financial/expenses?after=2026-12-31&before=2026-01-01`
**Then** the response is `400` with a validation error on the `before` field and the message `Before date must be on or after after date`

**Traceability:** FR-FIN-017  
**Tests:** `tests/modules/financial/expenses/list-invalid-date-range.test.ts`

---

#### US-FIN-007: Admin or finance manager reads a single financial expense

**As an** `ADMIN` or `FINANCE_MANAGER` user
**I want** to read a single financial expense
**So that** I can view its details

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `FINANCE_MANAGER` user and an existing expense id, when the user submits `GET /api/financial/expenses/{expenseId}`, then the response is `200` with the expense record.
- AC2: Given an `{expenseId}` that does not correspond to any expense, when the request is processed, then the response is `404` with the message `Expense not found`.
- AC3: Given an `{expenseId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `expenseId` parameter.
- AC4: Given a non-`ADMIN`, non-`FINANCE_MANAGER` authenticated staff user, when the user submits `GET /api/financial/expenses/{expenseId}`, then the response is `403`.
- AC5: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-FIN-018  
**Endpoints:** `GET /api/financial/expenses/{expenseId}`  
**Tests:** `tests/modules/financial/expenses/get.test.ts`

---

#### US-FIN-008: Admin or finance manager creates a financial expense

**As an** `ADMIN` or `FINANCE_MANAGER` user
**I want** to record a financial expense against an account
**So that** the account balance is reduced and the spending is tracked

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `FINANCE_MANAGER` user and a valid payload (`category`, `amount` positive number, `financialAccountId`, optional `description`), when the user submits `POST /api/financial/expenses`, then the response is `201` with the created expense including its `financialTransaction`.
- AC2: Given a successful creation, when the response is returned, then in a single database transaction: the source financial account is locked with `SELECT … FOR UPDATE`, the account is validated to exist and be active, the account's `balance` is validated to be at least the expense amount, the expense row is created with `created_by_id` set to the acting user's id, a `financial_transactions` row is created with `transactionType = EXPENSE`, `amount = data.amount`, `currency = account.currency`, `sourceAccountId = financialAccountId`, `expenseCategoryId = expense.id`, and `createdById = acting user`, and an audit row with `action = EXPENSE` and `entityType = EXPENSE` is written with `oldValues` containing the account snapshot before the posting and `newValues` containing the expense, the financial transaction, and the account snapshot after the posting.
- AC3: Given a `category = OTHER` and no `description` in the payload, when the request is validated, then the response is `400` with a validation error on the `description` field and the message `Description is required for OTHER expenses`.
- AC4: Given a `category` that is not one of the `ExpenseCategoryEnum` enum values, when the request is validated, then the response is `400` with a validation error on the `category` field.
- AC5: Given an `amount` that is zero or negative, when the request is validated, then the response is `400` with a validation error on the `amount` field.
- AC6: Given a `description` longer than 5000 characters, when the request is validated, then the response is `400` with a validation error on the `description` field.
- AC7: Given a `financialAccountId` that does not correspond to any account, when the request is processed, then the response is `404` with the message `Financial account not found` and no expense is created.
- AC8: Given a financial account whose `isActive = false`, when the request is processed, then the response is `400` with the message `Financial account is inactive` and no expense is created.
- AC9: Given a financial account whose `balance` is less than the expense amount, when the request is processed, then the response is `400` with the message `Insufficient funds` and no expense is created.
- AC10: Given a non-`ADMIN`, non-`FINANCE_MANAGER` authenticated staff user, when the user submits `POST /api/financial/expenses`, then the response is `403`.
- AC11: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-FIN-019, FR-FIN-020, FR-FIN-021, FR-FIN-022, FR-FIN-023, FR-FIN-024  
**Endpoints:** `POST /api/financial/expenses`  
**Tests:** `tests/modules/financial/expenses/create.test.ts`

##### Scenario S-FIN-007: Creating an OTHER expense without a description is refused

**Given** an authenticated `ADMIN` user
**When** the user submits `POST /api/financial/expenses` with `category = OTHER`, `amount = 100`, `financialAccountId = A1`, and no `description`
**Then** the response is `400` with a validation error on the `description` field and the message `Description is required for OTHER expenses`
**And** no expense is created
**And** no financial transaction is created

**Traceability:** FR-FIN-021  
**Tests:** `tests/modules/financial/expenses/create-other-without-description.test.ts`

##### Scenario S-FIN-008: Creating an expense with insufficient account balance is refused

**Given** an authenticated `ADMIN` user
**And** a financial account `A1` with `balance = 50` and `isActive = true`
**When** the user submits `POST /api/financial/expenses` with `financialAccountId = A1` and `amount = 100`
**Then** the response is `400` with the message `Insufficient funds`
**And** `A1`'s `balance` remains 50
**And** no expense is created
**And** no financial transaction is created
**And** no audit row is written

**Traceability:** FR-FIN-024  
**Tests:** `tests/modules/financial/expenses/create-insufficient-funds.test.ts`

##### Scenario S-FIN-009: Creating an expense locks the account row and records the transaction atomically

**Given** an authenticated `ADMIN` user
**And** a financial account `A1` with `currency = "USD"`, `isActive = true`, and `balance = 500`
**When** the user submits `POST /api/financial/expenses` with `financialAccountId = A1`, `category = RENT`, and `amount = 200`
**Then** the expense posting transaction executes with `SELECT … FOR UPDATE` on the `financial_accounts` row for `A1`
**And** the account's `balance` becomes 300
**And** an `expenses` row is created with `category = RENT`, `amount = 200`, `financialAccountId = A1`, and `createdById = acting user`
**And** a `financial_transactions` row is created with `transactionType = EXPENSE`, `amount = 200`, `currency = "USD"`, `sourceAccountId = A1`, `expenseCategoryId = expense.id`, and `createdById = acting user`
**And** an audit row with `action = EXPENSE`, `entityType = EXPENSE`, and `entityId = expense.id` is written with `oldValues.financialAccount` containing the balance before and `newValues.financialAccount` containing the balance after, plus `newValues.expense` and `newValues.financialTransaction`

**Traceability:** FR-FIN-019, FR-FIN-020, FR-FIN-022  
**Tests:** `tests/modules/financial/expenses/create-locking.test.ts`

---

### Financial transactions (`/api/financial/transactions`)

#### US-FIN-009: Admin, finance manager, or project manager lists financial transactions

**As an** `ADMIN`, `FINANCE_MANAGER`, or `PROJECT_MANAGER` user
**I want** to list financial transactions with filters and pagination
**So that** I can audit the financial movements

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user, when the user submits `GET /api/financial/transactions` with no query parameters, then the response is `200` with `data` containing up to 20 transactions and `meta` containing `{ page: 1, limit: 20, total, totalPages }`.
- AC2: Given the `transactionType` query parameter, when the user submits `GET /api/financial/transactions?transactionType=TRANSFER`, then `data` contains only transactions with that type.
- AC3: Given a `transactionType` that is not one of the `FinancialTransactionType` enum values (`DONATION`, `PROJECT_DESIGNATED_DONATION`, `ALLOCATION`, `EXPENSE`, `TRANSFER`, `ADJUSTMENT`, `PROJECT_EXPENSE`, `SALARY`), when the request is validated, then the response is `400` with a validation error on the `transactionType` field.
- AC4: Given the `projectFundId` query parameter, when the user submits `GET /api/financial/transactions?projectFundId=1`, then `data` contains only transactions with that `projectFundId`.
- AC5: Given the `search` query parameter, when the user submits `GET /api/financial/transactions?search=transfer`, then `data` contains only transactions whose searchable fields match `transfer`.
- AC6: Given a `search` shorter than 1 character or longer than 255 characters, when the request is validated, then the response is `400` with a validation error on the `search` field.
- AC7: Given an authenticated `PROJECT_MANAGER` user, when the user submits `GET /api/financial/transactions`, then `data` contains only transactions whose project fund's project's `projectManagerId` matches the caller's id and `meta.total` reflects the filtered count.
- AC8: Given a `page` and `limit` in the query, when the user submits `GET /api/financial/transactions?page=2&limit=10`, then `data` contains the second page of up to 10 transactions and `meta.page` is `2`.
- AC9: Given a `limit` greater than 100, when the request is validated, then the response is `400` with a validation error on the `limit` field.
- AC10: Given an authenticated `FINANCE_MANAGER` user, when the user submits `GET /api/financial/transactions`, then the response is `200` with the same shape as the `ADMIN` response (no scoping).
- AC11: Given a non-`ADMIN`, non-`FINANCE_MANAGER`, non-`PROJECT_MANAGER` authenticated staff user, when the user submits `GET /api/financial/transactions`, then the response is `403`.
- AC12: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-FIN-025, FR-FIN-026, FR-FIN-027  
**Endpoints:** `GET /api/financial/transactions`  
**Tests:** `tests/modules/financial/transactions/list.test.ts`

##### Scenario S-FIN-010: Project manager lists transactions and sees only their projects' transactions

**Given** an authenticated `PROJECT_MANAGER` whose `id` is `U1`
**And** a transaction `T1` whose project fund's project has `projectManagerId = U1`
**And** a transaction `T2` whose project fund's project has `projectManagerId = U2`
**When** the user submits `GET /api/financial/transactions`
**Then** the response is `200`
**And** `data` contains `T1` and does not contain `T2`
**And** `meta.total` reflects only transactions for projects assigned to `U1`

**Traceability:** FR-FIN-027  
**Tests:** `tests/modules/financial/transactions/list-project-manager-scoping.test.ts`

---

#### US-FIN-010: Admin, finance manager, or project manager reads a single financial transaction

**As an** `ADMIN`, `FINANCE_MANAGER`, or `PROJECT_MANAGER` user
**I want** to read a single financial transaction
**So that** I can view its details

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `FINANCE_MANAGER` user and an existing transaction id, when the user submits `GET /api/financial/transactions/{transactionId}`, then the response is `200` with the transaction record.
- AC2: Given an authenticated `PROJECT_MANAGER` whose `id` matches the transaction's project fund's project's `projectManagerId`, when the user submits `GET /api/financial/transactions/{transactionId}`, then the response is `200` with the transaction record.
- AC3: Given an authenticated `PROJECT_MANAGER` whose `id` does not match the transaction's project fund's project's `projectManagerId`, when the user submits `GET /api/financial/transactions/{transactionId}`, then the response is `403` with the message `Forbidden`.
- AC4: Given a `{transactionId}` that does not correspond to any transaction, when the request is processed, then the response is `404` with the message `Transaction not found`.
- AC5: Given a `{transactionId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `transactionId` parameter.
- AC6: Given a non-`ADMIN`, non-`FINANCE_MANAGER`, non-`PROJECT_MANAGER` authenticated staff user, when the user submits `GET /api/financial/transactions/{transactionId}`, then the response is `403`.
- AC7: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-FIN-028, FR-FIN-029  
**Endpoints:** `GET /api/financial/transactions/{transactionId}`  
**Tests:** `tests/modules/financial/transactions/get.test.ts`

##### Scenario S-FIN-011: Project manager reads a transaction outside their projects

**Given** an authenticated `PROJECT_MANAGER` whose `id` is `U1`
**And** a transaction `T2` whose project fund's project has `projectManagerId = U2`
**When** the user submits `GET /api/financial/transactions/{T2}`
**Then** the response is `403` with the message `Forbidden`

**Traceability:** FR-FIN-029  
**Tests:** `tests/modules/financial/transactions/get-project-manager-forbidden.test.ts`

---

#### US-FIN-011: Admin or finance manager creates a financial transfer

**As an** `ADMIN` or `FINANCE_MANAGER` user
**I want** to transfer funds between two financial accounts of the same currency
**So that** the source account balance is reduced and the destination account balance is increased

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `FINANCE_MANAGER` user and a valid payload (`sourceAccountId`, `destinationAccountId`, `amount` positive number, optional `notes`), when the user submits `POST /api/financial/transactions/transfer`, then the response is `201` with the created transaction whose `transactionType = TRANSFER`.
- AC2: Given a successful transfer, when the response is returned, then in a single database transaction: the source and destination account rows are locked with `SELECT … FOR UPDATE` in a stable id order, both accounts are validated to exist and be active, both accounts are validated to have the same currency, the source account's `balance` is validated to be at least the transfer amount, a `financial_transactions` row is created with `transactionType = TRANSFER`, `amount = data.amount`, `currency = sourceAccount.currency`, `sourceAccountId`, `destinationAccountId`, and `createdById = acting user`, and an audit row with `action = TRANSFER` and `entityType = FINANCIAL_TRANSACTION` is written with `oldValues` containing the source and destination account snapshots before the transfer and `newValues` containing the snapshots after the transfer.
- AC3: Given a `sourceAccountId` equal to `destinationAccountId`, when the request is validated, then the response is `400` with a validation error on the `destinationAccountId` field and the message `Source and destination accounts must be different`.
- AC4: Given a `sourceAccountId` that does not correspond to any account, when the request is processed, then the response is `404` with the message `Source financial account not found` and no balances are changed.
- AC5: Given a `destinationAccountId` that does not correspond to any account, when the request is processed, then the response is `404` with the message `Destination financial account not found` and no balances are changed.
- AC6: Given a source account whose `isActive = false`, when the request is processed, then the response is `400` with the message `Source financial account is inactive` and no balances are changed.
- AC7: Given a destination account whose `isActive = false`, when the request is processed, then the response is `400` with the message `Destination financial account is inactive` and no balances are changed.
- AC8: Given a source account and a destination account with different currencies, when the request is processed, then the response is `400` with the message `Source and destination accounts must use the same currency` and no balances are changed.
- AC9: Given a source account whose `balance` is less than the transfer amount, when the request is processed, then the response is `400` with the message `Insufficient funds` and no balances are changed.
- AC10: Given an `amount` that is zero or negative, when the request is validated, then the response is `400` with a validation error on the `amount` field.
- AC11: Given a `notes` longer than 5000 characters, when the request is validated, then the response is `400` with a validation error on the `notes` field.
- AC12: Given an authenticated staff user whose role is not `ADMIN` or `FINANCE_MANAGER`, when the user submits `POST /api/financial/transactions/transfer`, then the response is `403`.
- AC13: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-FIN-030, FR-FIN-031, FR-FIN-032, FR-FIN-033, FR-FIN-034, FR-FIN-035  
**Endpoints:** `POST /api/financial/transactions/transfer`  
**Tests:** `tests/modules/financial/transactions/transfer.test.ts`

##### Scenario S-FIN-012: Transfer between the same account is refused

**Given** an authenticated `ADMIN` user
**And** a financial account `A1`
**When** the user submits `POST /api/financial/transactions/transfer` with `sourceAccountId = A1` and `destinationAccountId = A1`
**Then** the response is `400` with a validation error on the `destinationAccountId` field and the message `Source and destination accounts must be different`
**And** no transaction is created
**And** no balances are changed

**Traceability:** FR-FIN-031  
**Tests:** `tests/modules/financial/transactions/transfer-same-account.test.ts`

##### Scenario S-FIN-013: Transfer between accounts with different currencies is refused

**Given** an authenticated `ADMIN` user
**And** a source account `A1` with `currency = "USD"` and `isActive = true` and `balance = 500`
**And** a destination account `A2` with `currency = "ILS"` and `isActive = true` and `balance = 500`
**When** the user submits `POST /api/financial/transactions/transfer` with `sourceAccountId = A1`, `destinationAccountId = A2`, and `amount = 100`
**Then** the response is `400` with the message `Source and destination accounts must use the same currency`
**And** `A1`'s `balance` remains 500
**And** `A2`'s `balance` remains 500
**And** no transaction is created

**Traceability:** FR-FIN-035  
**Tests:** `tests/modules/financial/transactions/transfer-currency-mismatch.test.ts`

##### Scenario S-FIN-014: Transfer with insufficient source balance is refused

**Given** an authenticated `ADMIN` user
**And** a source account `A1` with `currency = "USD"`, `isActive = true`, and `balance = 50`
**And** a destination account `A2` with `currency = "USD"`, `isActive = true`, and `balance = 500`
**When** the user submits `POST /api/financial/transactions/transfer` with `sourceAccountId = A1`, `destinationAccountId = A2`, and `amount = 100`
**Then** the response is `400` with the message `Insufficient funds`
**And** `A1`'s `balance` remains 50
**And** `A2`'s `balance` remains 500
**And** no transaction is created

**Traceability:** FR-FIN-034  
**Tests:** `tests/modules/financial/transactions/transfer-insufficient-funds.test.ts`

##### Scenario S-FIN-015: Transfer locks both accounts in a stable order to avoid deadlocks

**Given** an authenticated `ADMIN` user
**And** a source account `A1` with `currency = "USD"`, `isActive = true`, and `balance = 500`
**And** a destination account `A2` with `currency = "USD"`, `isActive = true`, and `balance = 500`
**When** the user submits `POST /api/financial/transactions/transfer` with `sourceAccountId = A1`, `destinationAccountId = A2`, and `amount = 100`
**Then** the transfer transaction executes with `SELECT … FOR UPDATE` on the `financial_accounts` rows for `A1` and `A2` in ascending id order
**And** `A1`'s `balance` becomes 400
**And** `A2`'s `balance` becomes 600
**And** a `financial_transactions` row is created with `transactionType = TRANSFER`, `amount = 100`, `currency = "USD"`, `sourceAccountId = A1`, `destinationAccountId = A2`, and `createdById = acting user`
**And** an audit row with `action = TRANSFER`, `entityType = FINANCIAL_TRANSACTION`, and `entityId = transaction.id` is written with `oldValues.sourceAccount`, `oldValues.destinationAccount`, `newValues.sourceAccount`, `newValues.destinationAccount`, and `newValues.financialTransaction`

**Traceability:** FR-FIN-030, FR-FIN-032, FR-FIN-033  
**Tests:** `tests/modules/financial/transactions/transfer-locking.test.ts`

---

#### US-FIN-012: Admin or finance manager creates a financial allocation to a project

**As an** `ADMIN` or `FINANCE_MANAGER` user
**I want** to allocate funds from a financial account to a project
**So that** the project fund receives the allocation and the source account's available-for-allocation balance is reduced

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `FINANCE_MANAGER` user and a valid payload (`sourceAccountId`, optional `destinationAccountId`, `projectId`, `amount` positive number, optional `notes`), when the user submits `POST /api/financial/transactions/allocation`, then the response is `201` with the created transaction whose `transactionType = ALLOCATION` and whose `projectFundId` is set to the project fund for `(projectId, destinationAccountId ?? sourceAccountId)`.
- AC2: Given a successful allocation, when the response is returned, then in a single database transaction: the affected account rows are locked in ascending id order, the source account is validated to exist and be active, the destination account (when supplied) is validated to exist, be active, and have the same currency as the source account, the project is validated to exist, the source account's available-for-allocation balance is validated to be at least the allocation amount, a `project_funds` row is upserted for `(projectId, destinationAccountId ?? sourceAccountId)` and locked, a `financial_transactions` row is created with `transactionType = ALLOCATION`, `amount = data.amount`, `currency = sourceAccount.currency`, `sourceAccountId`, optional `destinationAccountId`, `projectFundId = fund.id`, and `createdById = acting user`, the fund's `updated_at` is touched, and an audit row with `action = PROCESS` and `entityType = FINANCIAL_TRANSACTION` is written with `oldValues` containing the source and destination account snapshots and the project fund snapshot (or `null` when the fund was created by this allocation), and `newValues` containing the updated snapshots and the transaction.
- AC3: Given a `destinationAccountId` equal to `sourceAccountId`, when the request is validated, then the response is `400` with a validation error on the `destinationAccountId` field and the message `Source and destination accounts must be different`.
- AC4: Given a `sourceAccountId` that does not correspond to any account, when the request is processed, then the response is `404` with the message `Source financial account not found` and no balances are changed.
- AC5: Given a `destinationAccountId` that does not correspond to any account, when the request is processed, then the response is `404` with the message `Destination financial account not found` and no balances are changed.
- AC6: Given a source account whose `isActive = false`, when the request is processed, then the response is `400` with the message `Source financial account is inactive` and no balances are changed.
- AC7: Given a destination account whose `isActive = false`, when the request is processed, then the response is `400` with the message `Destination financial account is inactive` and no balances are changed.
- AC8: Given a source account and a destination account with different currencies, when the request is processed, then the response is `400` with the message `Source and destination accounts must use the same currency` and no balances are changed.
- AC9: Given a `projectId` that does not correspond to any project, when the request is processed, then the response is `404` with the message `Project not found` and no balances are changed.
- AC10: Given a source account whose available-for-allocation balance is less than the allocation amount, when the request is processed, then the response is `400` with the message `Insufficient funds` and no balances are changed.
- AC11: Given an `amount` that is zero or negative, when the request is validated, then the response is `400` with a validation error on the `amount` field.
- AC12: Given a `notes` longer than 5000 characters, when the request is validated, then the response is `400` with a validation error on the `notes` field.
- AC13: Given a non-`ADMIN`, non-`FINANCE_MANAGER` authenticated staff user, when the user submits `POST /api/financial/transactions/allocation`, then the response is `403`.
- AC14: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-FIN-036, FR-FIN-037, FR-FIN-038, FR-FIN-039, FR-FIN-040, FR-FIN-041  
**Endpoints:** `POST /api/financial/transactions/allocation`  
**Tests:** `tests/modules/financial/transactions/allocation.test.ts`

##### Scenario S-FIN-016: Allocation to a project whose fund does not yet exist creates the fund

**Given** an authenticated `FINANCE_MANAGER` user
**And** a source account `A1` with `currency = "USD"`, `isActive = true`, and available-for-allocation balance of 500
**And** a project `PR1` that has no `project_funds` row for `A1`
**When** the user submits `POST /api/financial/transactions/allocation` with `sourceAccountId = A1`, no `destinationAccountId`, `projectId = PR1`, and `amount = 200`
**Then** the response is `201`
**And** a `project_funds` row `F1` is created for `(PR1, A1)`
**And** `F1`'s allocated balance becomes 200
**And** a `financial_transactions` row is created with `transactionType = ALLOCATION`, `amount = 200`, `currency = "USD"`, `sourceAccountId = A1`, `projectFundId = F1`, and `createdById = acting user`
**And** an audit row with `action = PROCESS`, `entityType = FINANCIAL_TRANSACTION`, and `projectId = PR1` is written with `oldValues.projectFund = null` and `newValues.projectFund` containing the fund snapshot

**Traceability:** FR-FIN-036, FR-FIN-037, FR-FIN-038  
**Tests:** `tests/modules/financial/transactions/allocation-creates-fund.test.ts`

##### Scenario S-FIN-017: Allocation with insufficient available-for-allocation balance is refused

**Given** an authenticated `ADMIN` user
**And** a source account `A1` with available-for-allocation balance of 50
**And** a project `PR1`
**When** the user submits `POST /api/financial/transactions/allocation` with `sourceAccountId = A1`, `projectId = PR1`, and `amount = 100`
**Then** the response is `400` with the message `Insufficient funds`
**And** `A1`'s available-for-allocation balance remains 50
**And** no `project_funds` row is created
**And** no transaction is created

**Traceability:** FR-FIN-040  
**Tests:** `tests/modules/financial/transactions/allocation-insufficient-funds.test.ts`

---

#### US-FIN-013: Admin or finance manager creates a financial adjustment

**As an** `ADMIN` or `FINANCE_MANAGER` user
**I want** to record a financial adjustment on an account
**So that** discrepancies found during reconciliation can be corrected

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `FINANCE_MANAGER` user and a valid payload (`destinationAccountId`, `amount` positive number, `notes` of 1–5000 characters), when the user submits `POST /api/financial/transactions/adjustment`, then the response is `201` with the created transaction whose `transactionType = ADJUSTMENT`.
- AC2: Given a successful adjustment, when the response is returned, then in a single database transaction: the destination account row is locked with `SELECT … FOR UPDATE`, the account is validated to exist and be active, a `financial_transactions` row is created with `transactionType = ADJUSTMENT`, `amount = data.amount`, `currency = destinationAccount.currency`, `notes = data.notes`, `destinationAccountId`, and `createdById = acting user`, and an audit row with `action = ADJUSTMENT` and `entityType = FINANCIAL_TRANSACTION` is written with `oldValues` containing the destination account snapshot before the adjustment and `newValues` containing the destination account snapshot after the adjustment and the transaction.
- AC3: Given a `destinationAccountId` that does not correspond to any account, when the request is processed, then the response is `404` with the message `Destination financial account not found` and no transaction is created.
- AC4: Given a destination account whose `isActive = false`, when the request is processed, then the response is `400` with the message `Destination financial account is inactive` and no transaction is created.
- AC5: Given an `amount` that is zero or negative, when the request is validated, then the response is `400` with a validation error on the `amount` field.
- AC6: Given a `notes` that is missing, empty, or longer than 5000 characters, when the request is validated, then the response is `400` with a validation error on the `notes` field.
- AC7: Given a non-`ADMIN`, non-`FINANCE_MANAGER` authenticated staff user, when the user submits `POST /api/financial/transactions/adjustment`, then the response is `403`.
- AC8: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-FIN-042, FR-FIN-043, FR-FIN-044, FR-FIN-045  
**Endpoints:** `POST /api/financial/transactions/adjustment`  
**Tests:** `tests/modules/financial/transactions/adjustment.test.ts`

##### Scenario S-FIN-018: Adjustment without notes is refused

**Given** an authenticated `ADMIN` user
**And** a destination account `A1`
**When** the user submits `POST /api/financial/transactions/adjustment` with `destinationAccountId = A1` and `amount = 100` but no `notes`
**Then** the response is `400` with a validation error on the `notes` field
**And** no transaction is created
**And** no balance is changed

**Traceability:** FR-FIN-045  
**Tests:** `tests/modules/financial/transactions/adjustment-no-notes.test.ts`

##### Scenario S-FIN-019: Adjustment on an inactive account is refused

**Given** an authenticated `ADMIN` user
**And** a destination account `A1` whose `isActive = false`
**When** the user submits `POST /api/financial/transactions/adjustment` with `destinationAccountId = A1`, `amount = 100`, and `notes = "Reconciliation"`
**Then** the response is `400` with the message `Destination financial account is inactive`
**And** no transaction is created
**And** no balance is changed

**Traceability:** FR-FIN-044  
**Tests:** `tests/modules/financial/transactions/adjustment-inactive-account.test.ts`

---

## 3.10.2 Scenarios for complex flows (Given/When/Then)

| Scenario | Parent story | Summary |
|---|---|---|
| S-FIN-001 | US-FIN-003 | Creating a financial account with a duplicate name and currency is refused |
| S-FIN-002 | US-FIN-003 | Creating a financial account with the same name but a different currency is allowed |
| S-FIN-003 | US-FIN-004 | Changing the currency of an account that has transactions is refused |
| S-FIN-004 | US-FIN-004 | Changing the currency of an account that has project funds is refused |
| S-FIN-005 | US-FIN-005 | Deactivating a financial account is idempotent |
| S-FIN-006 | US-FIN-006 | Listing expenses with `after` later than `before` is refused |
| S-FIN-007 | US-FIN-008 | Creating an OTHER expense without a description is refused |
| S-FIN-008 | US-FIN-008 | Creating an expense with insufficient account balance is refused |
| S-FIN-009 | US-FIN-008 | Creating an expense locks the account row and records the transaction atomically |
| S-FIN-010 | US-FIN-009 | Project manager lists transactions and sees only their projects' transactions |
| S-FIN-011 | US-FIN-010 | Project manager reads a transaction outside their projects |
| S-FIN-012 | US-FIN-011 | Transfer between the same account is refused |
| S-FIN-013 | US-FIN-011 | Transfer between accounts with different currencies is refused |
| S-FIN-014 | US-FIN-011 | Transfer with insufficient source balance is refused |
| S-FIN-015 | US-FIN-011 | Transfer locks both accounts in a stable order to avoid deadlocks |
| S-FIN-016 | US-FIN-012 | Allocation to a project whose fund does not yet exist creates the fund |
| S-FIN-017 | US-FIN-012 | Allocation with insufficient available-for-allocation balance is refused |
| S-FIN-018 | US-FIN-013 | Adjustment without notes is refused |
| S-FIN-019 | US-FIN-013 | Adjustment on an inactive account is refused |

---

## 3.10.3 Traceability Table (FR-ID ↔ story ↔ endpoint ↔ test)

| FR-ID | Story | Endpoints | Tests |
|---|---|---|---|
| FR-FIN-001 | US-FIN-001 | `GET /api/financial/accounts` | `tests/modules/financial/accounts/list.test.ts` |
| FR-FIN-002 | US-FIN-001 | `GET /api/financial/accounts` | `tests/modules/financial/accounts/list.test.ts` |
| FR-FIN-003 | US-FIN-002 | `GET /api/financial/accounts/{accountId}` | `tests/modules/financial/accounts/get.test.ts` |
| FR-FIN-004 | US-FIN-003 | `POST /api/financial/accounts` | `tests/modules/financial/accounts/create.test.ts` |
| FR-FIN-005 | US-FIN-003 | `POST /api/financial/accounts` | `tests/modules/financial/accounts/create.test.ts` |
| FR-FIN-006 | US-FIN-003 | `POST /api/financial/accounts` | `tests/modules/financial/accounts/create.test.ts`, `tests/modules/financial/accounts/create-duplicate.test.ts`, `tests/modules/financial/accounts/create-same-name-different-currency.test.ts` |
| FR-FIN-007 | US-FIN-003 | `POST /api/financial/accounts` | `tests/modules/financial/accounts/create.test.ts` |
| FR-FIN-008 | US-FIN-004 | `PATCH /api/financial/accounts/{accountId}` | `tests/modules/financial/accounts/update.test.ts` |
| FR-FIN-009 | US-FIN-004 | `PATCH /api/financial/accounts/{accountId}` | `tests/modules/financial/accounts/update.test.ts` |
| FR-FIN-010 | US-FIN-004 | `PATCH /api/financial/accounts/{accountId}` | `tests/modules/financial/accounts/update.test.ts`, `tests/modules/financial/accounts/update-currency-with-transactions.test.ts`, `tests/modules/financial/accounts/update-currency-with-funds.test.ts` |
| FR-FIN-011 | US-FIN-004 | `PATCH /api/financial/accounts/{accountId}` | `tests/modules/financial/accounts/update.test.ts` |
| FR-FIN-012 | US-FIN-005 | `DELETE /api/financial/accounts/{accountId}` | `tests/modules/financial/accounts/deactivate.test.ts` |
| FR-FIN-013 | US-FIN-005 | `DELETE /api/financial/accounts/{accountId}` | `tests/modules/financial/accounts/deactivate.test.ts`, `tests/modules/financial/accounts/deactivate-idempotent.test.ts` |
| FR-FIN-014 | US-FIN-006 | `GET /api/financial/expenses` | `tests/modules/financial/expenses/list.test.ts` |
| FR-FIN-015 | US-FIN-006 | `GET /api/financial/expenses` | `tests/modules/financial/expenses/list.test.ts` |
| FR-FIN-016 | US-FIN-006 | `GET /api/financial/expenses` | `tests/modules/financial/expenses/list.test.ts` |
| FR-FIN-017 | US-FIN-006 | `GET /api/financial/expenses` | `tests/modules/financial/expenses/list.test.ts`, `tests/modules/financial/expenses/list-invalid-date-range.test.ts` |
| FR-FIN-018 | US-FIN-007 | `GET /api/financial/expenses/{expenseId}` | `tests/modules/financial/expenses/get.test.ts` |
| FR-FIN-019 | US-FIN-008 | `POST /api/financial/expenses` | `tests/modules/financial/expenses/create.test.ts`, `tests/modules/financial/expenses/create-locking.test.ts` |
| FR-FIN-020 | US-FIN-008 | `POST /api/financial/expenses` | `tests/modules/financial/expenses/create.test.ts`, `tests/modules/financial/expenses/create-locking.test.ts` |
| FR-FIN-021 | US-FIN-008 | `POST /api/financial/expenses` | `tests/modules/financial/expenses/create.test.ts`, `tests/modules/financial/expenses/create-other-without-description.test.ts` |
| FR-FIN-022 | US-FIN-008 | `POST /api/financial/expenses` | `tests/modules/financial/expenses/create.test.ts`, `tests/modules/financial/expenses/create-locking.test.ts` |
| FR-FIN-023 | US-FIN-008 | `POST /api/financial/expenses` | `tests/modules/financial/expenses/create.test.ts` |
| FR-FIN-024 | US-FIN-008 | `POST /api/financial/expenses` | `tests/modules/financial/expenses/create.test.ts`, `tests/modules/financial/expenses/create-insufficient-funds.test.ts` |
| FR-FIN-025 | US-FIN-009 | `GET /api/financial/transactions` | `tests/modules/financial/transactions/list.test.ts` |
| FR-FIN-026 | US-FIN-009 | `GET /api/financial/transactions` | `tests/modules/financial/transactions/list.test.ts` |
| FR-FIN-027 | US-FIN-009 | `GET /api/financial/transactions` | `tests/modules/financial/transactions/list.test.ts`, `tests/modules/financial/transactions/list-project-manager-scoping.test.ts` |
| FR-FIN-028 | US-FIN-010 | `GET /api/financial/transactions/{transactionId}` | `tests/modules/financial/transactions/get.test.ts` |
| FR-FIN-029 | US-FIN-010 | `GET /api/financial/transactions/{transactionId}` | `tests/modules/financial/transactions/get.test.ts`, `tests/modules/financial/transactions/get-project-manager-forbidden.test.ts` |
| FR-FIN-030 | US-FIN-011 | `POST /api/financial/transactions/transfer` | `tests/modules/financial/transactions/transfer.test.ts`, `tests/modules/financial/transactions/transfer-locking.test.ts` |
| FR-FIN-031 | US-FIN-011 | `POST /api/financial/transactions/transfer` | `tests/modules/financial/transactions/transfer.test.ts`, `tests/modules/financial/transactions/transfer-same-account.test.ts` |
| FR-FIN-032 | US-FIN-011 | `POST /api/financial/transactions/transfer` | `tests/modules/financial/transactions/transfer.test.ts`, `tests/modules/financial/transactions/transfer-locking.test.ts` |
| FR-FIN-033 | US-FIN-011 | `POST /api/financial/transactions/transfer` | `tests/modules/financial/transactions/transfer.test.ts`, `tests/modules/financial/transactions/transfer-locking.test.ts` |
| FR-FIN-034 | US-FIN-011 | `POST /api/financial/transactions/transfer` | `tests/modules/financial/transactions/transfer.test.ts`, `tests/modules/financial/transactions/transfer-insufficient-funds.test.ts` |
| FR-FIN-035 | US-FIN-011 | `POST /api/financial/transactions/transfer` | `tests/modules/financial/transactions/transfer.test.ts`, `tests/modules/financial/transactions/transfer-currency-mismatch.test.ts` |
| FR-FIN-036 | US-FIN-012 | `POST /api/financial/transactions/allocation` | `tests/modules/financial/transactions/allocation.test.ts`, `tests/modules/financial/transactions/allocation-creates-fund.test.ts` |
| FR-FIN-037 | US-FIN-012 | `POST /api/financial/transactions/allocation` | `tests/modules/financial/transactions/allocation.test.ts`, `tests/modules/financial/transactions/allocation-creates-fund.test.ts` |
| FR-FIN-038 | US-FIN-012 | `POST /api/financial/transactions/allocation` | `tests/modules/financial/transactions/allocation.test.ts`, `tests/modules/financial/transactions/allocation-creates-fund.test.ts` |
| FR-FIN-039 | US-FIN-012 | `POST /api/financial/transactions/allocation` | `tests/modules/financial/transactions/allocation.test.ts` |
| FR-FIN-040 | US-FIN-012 | `POST /api/financial/transactions/allocation` | `tests/modules/financial/transactions/allocation.test.ts`, `tests/modules/financial/transactions/allocation-insufficient-funds.test.ts` |
| FR-FIN-041 | US-FIN-012 | `POST /api/financial/transactions/allocation` | `tests/modules/financial/transactions/allocation.test.ts` |
| FR-FIN-042 | US-FIN-013 | `POST /api/financial/transactions/adjustment` | `tests/modules/financial/transactions/adjustment.test.ts` |
| FR-FIN-043 | US-FIN-013 | `POST /api/financial/transactions/adjustment` | `tests/modules/financial/transactions/adjustment.test.ts` |
| FR-FIN-044 | US-FIN-013 | `POST /api/financial/transactions/adjustment` | `tests/modules/financial/transactions/adjustment.test.ts`, `tests/modules/financial/transactions/adjustment-inactive-account.test.ts` |
| FR-FIN-045 | US-FIN-013 | `POST /api/financial/transactions/adjustment` | `tests/modules/financial/transactions/adjustment.test.ts`, `tests/modules/financial/transactions/adjustment-no-notes.test.ts` |
| FR-FIN-046 | US-FIN-012 | `POST /api/financial/transactions/allocation` | `tests/modules/financial/transactions/allocation.test.ts` |
| FR-FIN-047 | US-FIN-011 | `POST /api/financial/transactions/transfer` | `tests/modules/financial/transactions/transfer.test.ts` |
| FR-FIN-048 | US-FIN-012 | `POST /api/financial/transactions/allocation` | `tests/modules/financial/transactions/allocation.test.ts` |
| FR-FIN-049 | US-FIN-008 | `POST /api/financial/expenses` | `tests/modules/financial/expenses/create.test.ts` |
| FR-FIN-050 | US-FIN-006 | `GET /api/financial/expenses` | `tests/modules/financial/expenses/list.test.ts` |
| FR-FIN-051 | US-FIN-009 | `GET /api/financial/transactions` | `tests/modules/financial/transactions/list.test.ts` |
| FR-FIN-052 | US-FIN-010 | `GET /api/financial/transactions/{transactionId}` | `tests/modules/financial/transactions/get.test.ts` |
| FR-FIN-053 | US-FIN-001 | `GET /api/financial/accounts` | `tests/modules/financial/accounts/list.test.ts` |
| FR-FIN-054 | US-FIN-004 | `PATCH /api/financial/accounts/{accountId}` | `tests/modules/financial/accounts/update.test.ts` |
| FR-FIN-055 | US-FIN-005 | `DELETE /api/financial/accounts/{accountId}` | `tests/modules/financial/accounts/deactivate.test.ts` |
| FR-FIN-056 | US-FIN-008 | `POST /api/financial/expenses` | `tests/modules/financial/expenses/create.test.ts` |

---

## 3.10.4 Functional Requirements (reference list)

| FR-ID | Requirement |
|---|---|
| FR-FIN-001 | The system shall list financial accounts to `ADMIN` and `FINANCE_MANAGER` with pagination (`page` default 1, `limit` default 20, maximum 100) and a `search` filter (1–255 characters), and shall include `balance`, `totalReceived`, and `totalSpent` on each item. |
| FR-FIN-002 | The system shall validate the `limit` filter on `GET /api/financial/accounts` as not exceeding 100. |
| FR-FIN-003 | The system shall return a single financial account to `ADMIN` and `FINANCE_MANAGER` with `balance`, `totalReceived`, and `totalSpent`, or `404` with the message `Financial Account not found` when no such account exists. |
| FR-FIN-004 | The system shall allow `ADMIN` and `FINANCE_MANAGER` to create a financial account and shall write an audit row with `action = CREATE` and `entityType = FINANCIAL_ACCOUNT` in the same transaction. |
| FR-FIN-005 | The system shall default a new financial account's `currency` to `"USD"` when the payload omits it, and shall default `isActive` to `true`. |
| FR-FIN-006 | The system shall reject financial account creation when a `(name, currency)` pair already exists on another account, returning `409` with the message `A financial account with this name and currency already exists`. |
| FR-FIN-007 | The system shall validate the financial account creation payload (`name` 1–255 characters, `currency` in `{"ILS", "USD", "JOD"}`, `description` up to 5000 characters). |
| FR-FIN-008 | The system shall allow `ADMIN` and `FINANCE_MANAGER` to update a financial account's `name`, `currency`, and `description` and shall write an audit row with `action = UPDATE` and `entityType = FINANCIAL_ACCOUNT`. |
| FR-FIN-009 | The system shall reject a financial account update when the new `(name, currency)` pair already belongs to another account, returning `409`. |
| FR-FIN-010 | The system shall reject a currency change on a financial account that has any `financial_transactions` row or any `project_funds` row, returning `400` with the message `An account's currency cannot be changed after it has project funds or financial transactions`. |
| FR-FIN-011 | The system shall allow a currency change on a financial account that has no transactions and no project funds. |
| FR-FIN-012 | The system shall allow `ADMIN` and `FINANCE_MANAGER` to deactivate a financial account via `DELETE /api/financial/accounts/{accountId}`, setting `is_active = false` and writing an audit row with `action = DEACTIVATE` and `entityType = FINANCIAL_ACCOUNT`. |
| FR-FIN-013 | The system shall treat financial account deactivation as idempotent: deactivating an already-inactive account succeeds, leaves `is_active = false`, and writes an audit row with matching `oldValues` and `newValues`. |
| FR-FIN-014 | The system shall list financial expenses to `ADMIN` and `FINANCE_MANAGER` with pagination (`page` default 1, `limit` default 20, maximum 100), `category`, `financialAccountId`, `createdById`, `currency`, `after`, `before`, `sortBy` (default `createdAt`), and `sortOrder` (default `desc`) filters. |
| FR-FIN-015 | The system shall validate the `category` filter on `GET /api/financial/expenses` as an `ExpenseCategoryEnum` value, the `financialAccountId` and `createdById` filters as positive integer strings, the `currency` filter as `ILS`, `USD`, or `JOD`, the `sortBy` as `createdAt` or `amount`, and the `sortOrder` as `asc` or `desc`. |
| FR-FIN-016 | The system shall default `sortBy` to `createdAt` and `sortOrder` to `desc` when omitted from `GET /api/financial/expenses`. |
| FR-FIN-017 | The system shall reject a `GET /api/financial/expenses` query where both `after` and `before` are present and `after > before`, returning `400` with a validation error on the `before` field and the message `Before date must be on or after after date`. |
| FR-FIN-018 | The system shall return a single financial expense to `ADMIN` and `FINANCE_MANAGER`, or `404` with the message `Expense not found` when no such expense exists. |
| FR-FIN-019 | The system shall allow `ADMIN` and `FINANCE_MANAGER` to create a financial expense and shall post it in a single database transaction that locks the financial account row with `SELECT … FOR UPDATE` before reading its balance. |
| FR-FIN-020 | The system shall create a `financial_transactions` row with `transactionType = EXPENSE`, `amount = data.amount`, `currency = account.currency`, `sourceAccountId = financialAccountId`, `expenseCategoryId = expense.id`, and `createdById = acting user`, and shall write an audit row with `action = EXPENSE` and `entityType = EXPENSE` with `oldValues` and `newValues` capturing the account snapshot before and after the posting, the expense, and the financial transaction. |
| FR-FIN-021 | The system shall reject a financial expense creation when `category = OTHER` and `description` is not provided, returning `400` with a validation error on the `description` field and the message `Description is required for OTHER expenses`. |
| FR-FIN-022 | The system shall create the expense row with `created_by_id` set to the acting user's id and the `financial_transactions` row linked by `expense_category_id`. |
| FR-FIN-023 | The system shall reject a financial expense creation when the financial account is missing (`404`, `Financial account not found`) or inactive (`400`, `Financial account is inactive`). |
| FR-FIN-024 | The system shall reject a financial expense creation when the financial account's `balance` is less than the expense amount, returning `400` with the message `Insufficient funds`. |
| FR-FIN-025 | The system shall list financial transactions to `ADMIN`, `FINANCE_MANAGER`, and `PROJECT_MANAGER` with pagination (`page` default 1, `limit` default 20, maximum 100), `transactionType`, `projectFundId`, and `search` filters. |
| FR-FIN-026 | The system shall validate the `transactionType` filter on `GET /api/financial/transactions` as a `FinancialTransactionType` enum value, the `projectFundId` filter as a positive integer string, and the `search` filter as 1–255 characters. |
| FR-FIN-027 | The system shall restrict financial transaction listing for a `PROJECT_MANAGER` to transactions whose project fund's project's `project_manager_id` matches the caller's `id`. |
| FR-FIN-028 | The system shall return a single financial transaction to `ADMIN` and `FINANCE_MANAGER`, and to `PROJECT_MANAGER` when the transaction's project fund's project's `project_manager_id` matches the caller's `id`, or `404` with the message `Transaction not found` when no such transaction exists. |
| FR-FIN-029 | The system shall reject `GET /api/financial/transactions/{transactionId}` when the caller is a `PROJECT_MANAGER` whose `id` does not match the transaction's project fund's project's `projectManagerId`, returning `403` with the message `Forbidden`. |
| FR-FIN-030 | The system shall allow `ADMIN` and `FINANCE_MANAGER` to create a financial transfer via `POST /api/financial/transactions/transfer`, lock both account rows in ascending id order with `SELECT … FOR UPDATE` before reading balances, validate both accounts are active and share the same currency, validate the source balance is sufficient, create a `financial_transactions` row of type `TRANSFER`, and write an audit row with `action = TRANSFER` and `entityType = FINANCIAL_TRANSACTION` with `oldValues` and `newValues` capturing the source and destination account snapshots before and after the transfer. |
| FR-FIN-031 | The system shall reject a transfer when `sourceAccountId` equals `destinationAccountId`, returning `400` with a validation error on the `destinationAccountId` field and the message `Source and destination accounts must be different`. |
| FR-FIN-032 | The system shall reject a transfer when either the source or destination account is missing (`404`, `Source financial account not found` or `Destination financial account not found`) or inactive (`400`, `Source financial account is inactive` or `Destination financial account is inactive`). |
| FR-FIN-033 | The system shall reject a transfer when the source and destination accounts have different currencies, returning `400` with the message `Source and destination accounts must use the same currency`. |
| FR-FIN-034 | The system shall reject a transfer when the source account's balance is less than the transfer amount, returning `400` with the message `Insufficient funds`. |
| FR-FIN-035 | The system shall record the transfer's `currency` as the source account's currency and the transfer's `amount` as the payload's `amount`. |
| FR-FIN-036 | The system shall allow `ADMIN` and `FINANCE_MANAGER` to create a financial allocation via `POST /api/financial/transactions/allocation`, lock the affected account rows in ascending id order with `SELECT … FOR UPDATE` before reading balances, validate the source account is active and has sufficient available-for-allocation balance, validate the destination account (when supplied) is active and shares the source account's currency, validate the project exists, upsert a `project_funds` row for `(projectId, destinationAccountId ?? sourceAccountId)`, lock the fund row, create a `financial_transactions` row of type `ALLOCATION` with `projectFundId = fund.id`, touch the fund, and write an audit row with `action = PROCESS` and `entityType = FINANCIAL_TRANSACTION`. |
| FR-FIN-037 | The system shall create the allocation's `project_funds` row when it does not yet exist for the `(projectId, destinationAccountId ?? sourceAccountId)` pair, and shall capture `oldValues.projectFund = null` in the audit row. |
| FR-FIN-038 | The system shall record the allocation's `sourceAccountId`, optional `destinationAccountId`, `projectFundId`, `amount`, `currency`, and `createdById` on the created `financial_transactions` row. |
| FR-FIN-039 | The system shall reject an allocation when `destinationAccountId` equals `sourceAccountId` (`400`, `Source and destination accounts must be different`), when either account is missing (`404`) or inactive (`400`), when the currencies differ (`400`, `Source and destination accounts must use the same currency`), or when the project is missing (`404`, `Project not found`). |
| FR-FIN-040 | The system shall reject an allocation when the source account's available-for-allocation balance is less than the allocation amount, returning `400` with the message `Insufficient funds`. |
| FR-FIN-041 | The system shall validate the allocation payload (`sourceAccountId`, optional `destinationAccountId`, `projectId`, `amount` positive, `notes` up to 5000 characters) and reject any invalid field. |
| FR-FIN-042 | The system shall allow `ADMIN` and `FINANCE_MANAGER` to create a financial adjustment via `POST /api/financial/transactions/adjustment`, lock the destination account row with `SELECT … FOR UPDATE`, validate the account exists and is active, create a `financial_transactions` row of type `ADJUSTMENT` with `amount`, `currency = destinationAccount.currency`, `notes`, `destinationAccountId`, and `createdById = acting user`, and write an audit row with `action = ADJUSTMENT` and `entityType = FINANCIAL_TRANSACTION`. |
| FR-FIN-043 | The system shall record the adjustment's `notes` on the created `financial_transactions` row and require the field to be 1–5000 characters. |
| FR-FIN-044 | The system shall reject an adjustment when the destination account is missing (`404`, `Destination financial account not found`) or inactive (`400`, `Destination financial account is inactive`). |
| FR-FIN-045 | The system shall reject an adjustment when `notes` is missing, empty, or longer than 5000 characters, returning `400` with a validation error on the `notes` field. |
| FR-FIN-046 | The system shall validate the transfer payload (`sourceAccountId`, `destinationAccountId`, `amount` positive, `notes` up to 5000 characters) and reject any invalid field. |
| FR-FIN-047 | The system shall reject `POST /api/financial/transactions/transfer` when the caller is not `ADMIN` or `FINANCE_MANAGER`, returning `403`. |
| FR-FIN-048 | The system shall reject `POST /api/financial/transactions/allocation` when the caller is not `ADMIN` or `FINANCE_MANAGER`, returning `403`. |
| FR-FIN-049 | The system shall validate the expense creation payload (`category` in the `ExpenseCategoryEnum`, `amount` positive, `financialAccountId` positive integer string, `description` up to 5000 characters) and reject any invalid field. |
| FR-FIN-050 | The system shall validate the `after` and `before` filters on `GET /api/financial/expenses` as valid dates and reject `after > before` with a validation error on the `before` field. |
| FR-FIN-051 | The system shall return `meta` pagination on `GET /api/financial/transactions` with `page`, `limit`, and `total` reflecting the filtered query and the caller's authorization scope. |
| FR-FIN-052 | The system shall return `403` with the message `Forbidden` when a `PROJECT_MANAGER` reads a transaction outside their projects, and `404` with the message `Transaction not found` when no transaction exists for the id. |
| FR-FIN-053 | The system shall return `meta` pagination on `GET /api/financial/accounts` with `page`, `limit`, and `total` reflecting the filtered query. |
| FR-FIN-054 | The system shall validate the account update payload (`name` 1–255 characters, `currency` in `{"ILS", "USD", "JOD"}`, `description` up to 5000 characters) and reject any invalid field. |
| FR-FIN-055 | The system shall return `404` with the message `Financial Account not found` when the deactivation target does not correspond to any account. |
| FR-FIN-056 | The system shall reject `POST /api/financial/expenses` when the caller is not `ADMIN` or `FINANCE_MANAGER`, returning `403`. |

---

## 3.10.5 Known gaps and notes

- **`calculateBalance` vs `calculateAvailableForAllocation`:** the transfer flow uses `calculateBalance(sourceAccountId, tx)` to validate the source balance, while the allocation flow uses `calculateAvailableForAllocation(sourceAccountId, tx)`. The two helpers may compute different balances (for example, available-for-allocation may exclude funds already allocated to project funds). The exact formulas are defined in the repository. US-FIN-011 AC9 and US-FIN-012 AC10 state the relevant message (`Insufficient funds`); tests should assert the rejection message without assuming a specific balance formula. If the formulas differ, the transfer and allocation flows will reject at different balance thresholds for the same account. This should be verified in the repository and, if intentional, documented in `docs/API-specification.md`.
- **`createAllocation` destination default:** the `createAllocationSchema` marks `destinationAccountId` as optional. When omitted, the service computes `fundAccountId = destinationAccountId ?? sourceAccountId` and upserts a `project_funds` row for that account. The transaction is created with `sourceAccountId` and no `destinationAccountId` (since the destination was omitted). The audit row's `destinationAccount` is `null` when the destination was omitted. US-FIN-012 AC1 and AC2 capture this. The `destinationAccountId` field on the created transaction is absent when the payload omitted it.
- **`createAllocation` audit `oldValues.projectFund` is `null` when the fund is created by this allocation:** the service computes `existingFund = await projectFundRepository.findByProjectFinancialAccount(projectId, fundAccountId, tx)` before upserting and uses `existingFund ? await projectFundSnapshot(fund.id, tx) : null` for `oldValues.projectFund`. When the fund is created by the upsert, `oldValues.projectFund` is `null`. US-FIN-012 AC2 and S-FIN-016 capture this.
- **`createAllocation` does not touch the destination account's balance directly:** the allocation creates a `financial_transactions` row with `sourceAccountId` and optional `destinationAccountId`, and the source account's balance is reduced by the allocation (the account's `balance` is computed from financial transactions). The destination account's balance is unaffected unless the destination is different from the source. The transfer, by contrast, creates a transaction with both `sourceAccountId` and `destinationAccountId`, reducing the source and increasing the destination. US-FIN-012 AC2 states the available-for-allocation balance reduction; the destination account balance change is not part of the allocation contract.
- **`createTransfer` locks in ascending id order:** the transfer flow locks the two accounts in `[source, destination].sort((a, b) => a < b ? -1 : 1)` order. The allocation flow locks `[sourceAccountId, destinationAccountId].filter(...).sort((a, b) => a < b ? -1 : a > b ? 1 : 0)` order. Both are stable ascending order and compatible with each other, so concurrent transfers and allocations cannot deadlock with each other. US-FIN-011 AC2 and US-FIN-012 AC2 capture the order.
- **`createAdjustment` `notes` required:** the `createAdjustmentSchema` requires `notes` to be a non-empty string of 1–5000 characters, unlike the transfer and allocation schemas which allow `notes` to be omitted. US-FIN-013 AC6 and FR-FIN-045 capture this. A client that submits an adjustment without `notes` receives a `400`.
- **`createAdjustment` audit row `oldValues.sourceAccount = null` and `oldValues.projectFund = null`:** the adjustment only affects the destination account. The audit row's `oldValues.sourceAccount` and `oldValues.projectFund` are `null`. The `entityType = FINANCIAL_TRANSACTION` is shared across the transfer, allocation, and adjustment audit rows.
- **`createExpense` audit row `entityType = EXPENSE`:** the expense creation audit row uses `entityType = EXPENSE` and `entityId = expense.id` (not the transaction id). The `oldValues` and `newValues` contain the account snapshots and the expense and transaction. US-FIN-008 AC2 captures this. This is distinct from the transfer, allocation, and adjustment audit rows which use `entityType = FINANCIAL_TRANSACTION`.
- **`createExpense` returns `{ ...expense, financialTransaction: transaction }`:** the response body includes the expense fields plus a `financialTransaction` field with the created transaction. US-FIN-008 AC1 captures this. The `GET /api/financial/expenses/{expenseId}` handler returns the expense with its `financialTransaction` (via the repository's `findById` include), so the response shape is consistent across create and get.
- **`createExpense` does not check project fund balance:** the expense flow only checks the financial account's balance, not any project fund's balance. A project expense that is posted through `POST /api/project-expenses` checks both the fund's and the account's balances (see `07-project.md`), but a direct `POST /api/financial/expenses` does not involve a project fund. This is by design: a financial expense is a general operational expense, not a project expense. US-FIN-008 captures this.
- **`createExpense` accepts `category = SALARIES`:** the `ExpenseCategoryEnum` includes `SALARIES`. A financial expense with `category = SALARIES` is allowed through `POST /api/financial/expenses`; it is not linked to a `salary_payments` row. The salary payments flow (see `11-salaries.md`) creates its own financial transaction with `transactionType = SALARY`. The two flows are independent. US-FIN-008 does not add a specific check for `SALARIES`; the category is just another value of the enum.
- **`createExpense` lock order:** the expense flow locks the account row with `accountRepository.lockForPosting(financialAccountId, tx)` and then reads the account balance. The transfer and allocation flows lock multiple accounts in ascending id order. The expense flow locks a single account, so it is compatible with both. US-FIN-008 AC2 and S-FIN-009 capture this.
- **`list` on financial transactions with `PROJECT_MANAGER` scope:** the `list` handler adds `projectManagerId: parseId(requestUser.sub)` to the filters when the caller is a `PROJECT_MANAGER`. The repository's `findMany` is expected to apply this filter to `projectFund.project.projectManagerId`. US-FIN-009 AC7 and S-FIN-010 capture this. The `getById` handler checks `transaction.projectFund?.project.projectManagerId !== parseId(requestUser.sub)` and throws `403` when the check fails. US-FIN-010 AC2 and AC3 capture this.
- **`getById` on financial transactions for `PROJECT_MANAGER` when the transaction has no project fund:** the `getById` handler's check is `transaction.projectFund?.project.projectManagerId !== parseId(requestUser.sub)`. When `transaction.projectFund` is `undefined` or `null`, the optional chaining evaluates to `undefined`, which is `!== parseId(requestUser.sub)` (a bigint), so the check fails and the request returns `403`. This means a `PROJECT_MANAGER` cannot read a transaction with no project fund (for example a transfer between two accounts, an adjustment, an expense with no project, or a plain `DONATION` transaction). US-FIN-010 AC2 captures the positive case (transaction with a project fund for the caller's project); the negative case (transaction with no project fund) is not explicitly captured but is implied by AC3. If this behaviour is not intended, the check should be updated to allow `PROJECT_MANAGER` to read transactions with no project fund; the story would then be revised.
- **`list` on financial transactions for `PROJECT_MANAGER` with `projectFundId` filter:** the `list` handler adds both `projectFundId` (when supplied) and `projectManagerId` (when the caller is a `PROJECT_MANAGER`) to the filters. A `PROJECT_MANAGER` who supplies a `projectFundId` outside their projects will receive an empty result (not a `403`), because the filter intersection produces no rows. US-FIN-009 does not add a specific acceptance criterion for this intersection; it is captured indirectly by FR-FIN-027.
- **`createTransfer` / `createAllocation` / `createAdjustment` `projectId` on audit row:** the `createAndAudit` helper sets `projectId: updatedProjectFund.projectId` on the audit row when `data.projectFundId !== undefined` (which is true for allocations and false for transfers and adjustments). A transfer or adjustment audit row has no `projectId`. An allocation audit row has `projectId = fund.projectId`. US-FIN-012 AC2 captures the allocation case; US-FIN-011 AC2 and US-FIN-013 AC2 capture the transfer and adjustment cases (no `projectId`).
- **`createTransfer` / `createAllocation` audit `oldValues.sourceAccount` and `oldValues.destinationAccount`:** the `oldValues` snapshots are captured after the account rows are locked, so they reflect the committed state at lock time. The `newValues` snapshots are captured after the transaction is created, so they reflect the committed state after the posting. US-FIN-011 AC2 and US-FIN-012 AC2 capture this. Tests should assert the before and after balances in the audit row reflect the transfer amount.
- **`createAllocation` audit `oldValues.destinationAccount`:** when `destinationAccountId` is omitted, `oldValues.destinationAccount` is `null`. When `destinationAccountId` is supplied, `oldValues.destinationAccount` is the snapshot of that account. US-FIN-012 AC2 captures this.
- **`createTransfer` `amount` schema:** the `createTransferSchema` uses `amountSchema = z.number().positive(...)` and no integer constraint. A transfer amount of `100.50` is accepted. The `financial_transactions.amount` column is `Decimal(15, 2)`, so sub-cent precision is rounded by the database. The story does not add a precision check; if precision is part of the contract, the schema should add a `.multipleOf(0.01)` check.
- **`createExpense` `amount` schema:** the `createExpenseSchema` uses `z.number().positive(...)` and no integer constraint. Same precision consideration as the transfer amount.
- **`createAdjustment` `notes` schema requires `min(1)`:** the `createAdjustmentSchema` uses `notes: z.string().min(1).max(5000)`, which rejects an empty string. The transfer and allocation schemas allow `notes` to be omitted or empty. This is a deliberate difference for adjustments, since the reason for the adjustment is expected to be recorded. US-FIN-013 AC6 and FR-FIN-045 capture this.
- **`listExpensesQuerySchema` `superRefine` on `after`/`before`:** the schema rejects `after > before` with a validation error on the `before` field. This is a schema-level check; the service does not re-validate the range. US-FIN-006 AC8 and S-FIN-006 capture this.
- **`createAccountSchema` `currency` default:** the `createAccountSchema` uses `.default("USD")` for `currency`. When a client omits `currency`, the schema supplies `"USD"` and the service creates a `USD` account. US-FIN-003 AC7 captures this.
- **`updateAccountSchema` `currency` optional:** the `updateAccountSchema` is `createAccountSchema.partial()`, so `currency` is optional on update. When omitted, the service uses `oldAccount.currency` for the `(name, currency)` availability check and passes `data.currency ?? undefined` to the repository's `update`. The repository's `update` applies only the supplied fields. US-FIN-004 AC1 captures this.
- **`update` currency change check:** the `update` handler checks `data.currency !== undefined && data.currency !== oldAccount.currency` and then verifies no transactions and no project funds exist before allowing the change. A `data.currency` equal to the old currency is a no-op and passes the check without the transaction/fund validation. US-FIN-004 AC3 and AC4 capture this.
- **`list` on financial accounts `withCalculatedAmounts`:** the `list` handler computes `balance`, `totalReceived`, and `totalSpent` for each account in `data`. The `getById` handler does the same. The `create`, `update`, and `deactivate` handlers also call `withCalculatedAmounts` on the returned account. US-FIN-001 AC1, US-FIN-002 AC1, US-FIN-003 AC1, US-FIN-004 AC1, and US-FIN-005 AC1 capture this.
- **`deactivate` returns `withCalculatedAmounts(updatedAccount)`:** the deactivation handler returns the account with calculated amounts. US-FIN-005 AC1 captures the response shape.
- **`transactionRepository.hasAccountTransactions`:** the `update` handler calls `transactionRepository.hasAccountTransactions(accountId, tx)` to check whether the account has any `financial_transactions` row. The repository is expected to check for any transaction whose `sourceAccountId` or `destinationAccountId` equals the account id. US-FIN-004 AC3 captures the observable behaviour.
- **`accountRepository.hasProjectFunds`:** the `update` handler calls `accountRepository.hasProjectFunds(accountId, tx)` to check whether the account has any `project_funds` row. The repository is expected to check for any `project_funds` row whose `financial_account_id` equals the account id. US-FIN-004 AC4 captures the observable behaviour.
- **`create` and `update` catch `P2002` unique constraint violations:** the `create` and `update` handlers catch Prisma's `P2002` error and rethrow it as a `409` with the message `A financial account with this name and currency already exists`. This is a belt-and-braces check in addition to the `ensureAccountNameCurrencyAvailable` pre-check. A concurrent request that passes the pre-check but fails the unique constraint on insert is still returned as `409`. US-FIN-003 AC3 and US-FIN-004 AC5 capture the result; the concurrent-request path is covered by the same message.

---

## Change log

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-14 | — | Initial financial module functional requirements. Fourteen stories, nineteen scenarios, fifty-six FRs covering financial accounts CRUD with currency-change protection and idempotent deactivation, financial expenses with account locking and `OTHER`-category description check, and financial transfers, allocations, and adjustments with account locking in ascending id order, currency matching, balance checks, and audit capture. |