# Donation - Functional Requirements

**Module:** `src/modules/donation/`  
**Submodules:** `donor-auth`, `donors`, `donor-accounts`, `donations`  
**Endpoints covered:** 28 (see `docs/API-specification.md`)  
**Authorization reference:** `docs/authorization.md` §4.9  
**Stories:** 28 · **Scenarios:** 25 · **FRs:** 78

---

## 3.9.1 User Stories (with acceptance criteria)

### Donor authentication (`/api/donors`)

#### US-DON-001: Public user registers as a donor

**As a** public user
**I want** to register as a donor
**So that** I can donate money, items, and parcels

**Acceptance criteria**

- AC1: Given a valid payload (`name`, `contactPerson`, `phone`, `email`, `password`, `donorType`, `currency`), when the client submits `POST /api/donors/register`, then the response is `201` with `accessToken` and `refreshToken`.
- AC2: Given a successful registration, when the response is returned, then the donor is created with `password_hash` holding the bcrypt hash of the password, and the returned `refreshToken` is stored as a hash in `donors.refresh_token`.
- AC3: Given a `currency` in the payload, when the registration succeeds, then a `donor_accounts` row is created for the new donor with that currency and `status = ACTIVE`.
- AC4: Given a successful registration, when the response is returned, then an audit row with `action = CREATE` and `entityType = DONOR` is written in the same transaction.
- AC5: Given a `currency` in the payload, when the registration succeeds, then an audit row with `action = CREATE` and `entityType = DONOR_ACCOUNT` is written in the same transaction for the created account.
- AC6: Given an `email` that already belongs to another donor, when the request is processed, then the response is `409` with the message `Email already registered` and no donor is created.
- AC7: Given a `currency` that is not one of `ILS`, `USD`, `JOD`, when the request is validated, then the response is `400` with a validation error on the `currency` field.
- AC8: Given a `password` that fails the password policy, when the request is validated, then the response is `400` with a validation error on the `password` field.
- AC9: Given a `donorType` that is not one of the `DonorType` enum values (`INDIVIDUAL`, `ORGANIZATION`, `COMPANY`, `NGO`, `GOVERNMENT`), when the request is validated, then the response is `400` with a validation error on the `donorType` field.
- AC10: Given an `email` that is not a valid email address or is longer than 255 characters, when the request is validated, then the response is `400` with a validation error on the `email` field.
- AC11: Given a `name` or `contactPerson` longer than 255 characters, when the request is validated, then the response is `400` with a validation error on the offending field.
- AC12: Given a `phone` shorter than 5 or longer than 30 characters, when the request is validated, then the response is `400` with a validation error on the `phone` field.
- AC13: Given a `currency` omitted from the payload, when the registration succeeds, then `currency` defaults to `"USD"`.

**Traceability:** FR-DON-001, FR-DON-002, FR-DON-003, FR-DON-004, FR-DON-005, FR-DON-006  
**Endpoints:** `POST /api/donors/register`  
**Tests:** `tests/modules/donation/donor-auth/register.test.ts`

##### Scenario S-DON-001: Registering with a duplicate email is refused

**Given** a donor already exists with `email = "donor@example.com"`
**When** the client submits `POST /api/donors/register` with `email = "donor@example.com"` and an otherwise valid payload
**Then** the response is `409` with the message `Email already registered`
**And** no donor is created
**And** no donor account is created
**And** no audit row is written

**Traceability:** FR-DON-006  
**Tests:** `tests/modules/donation/donor-auth/register-duplicate-email.test.ts`

##### Scenario S-DON-002: Registering creates a donor account for the default currency

**Given** a valid registration payload with `currency` omitted
**When** the client submits `POST /api/donors/register`
**Then** the response is `201`
**And** the created donor has a `donor_accounts` row with `currency = "USD"`, `status = "ACTIVE"`, `totalDonated = 0`, `donationCount = 0`
**And** the response does not include the `passwordHash` or the raw `refreshToken` in the body beyond the token field

**Traceability:** FR-DON-003, FR-DON-004, FR-DON-005  
**Tests:** `tests/modules/donation/donor-auth/register-default-currency.test.ts`

---

#### US-DON-002: Donor logs in with email and password

**As a** donor
**I want** to authenticate with my email and password
**So that** I can create and manage donations

**Acceptance criteria**

- AC1: Given a registered donor and a correct password, when the client submits `POST /api/donors/login` with a valid email and password, then the response is `200` with `accessToken` and `refreshToken`.
- AC2: Given a successful login, when the response is returned, then `donors.refresh_token` is set to the hash of the returned refresh token and an audit row with `action = LOGIN` and `entityType = DONOR` is written.
- AC3: Given an unknown email or an incorrect password, when the client submits `POST /api/donors/login`, then the response is `401` with the message `Invalid email or password` and an audit row with `action = LOGIN_FAILED` and `entityType = DONOR` is written.
- AC4: Given an empty `password`, when the request is validated, then the response is `400` with a validation error on the `password` field.
- AC5: Given an `email` that is not a valid email address, when the request is validated, then the response is `400` with a validation error on the `email` field.

**Traceability:** FR-DON-007, FR-DON-008, FR-DON-009  
**Endpoints:** `POST /api/donors/login`  
**Tests:** `tests/modules/donation/donor-auth/login.test.ts`

##### Scenario S-DON-003: Failed donor login writes an audit row without a donor context

**Given** no donor exists with email `ghost@example.com`
**When** the client submits `POST /api/donors/login` with that email and any password
**Then** the response is `401` with the message `Invalid email or password`
**And** an audit row is written with `user_id = NULL`, `principal_type = DONOR`, `action = LOGIN_FAILED`, `entity_type = DONOR`, `entity_id = 0`, and `new_values` containing the attempted email

**Traceability:** FR-DON-009  
**Tests:** `tests/modules/donation/donor-auth/login-failed-audit.test.ts`

---

#### US-DON-003: Donor refreshes an expired access token

**As a** donor
**I want** to exchange a valid refresh token for a new access token
**So that** I can keep using the donor routes without logging in again

**Acceptance criteria**

- AC1: Given a valid, unexpired refresh token that matches the stored hash for a donor, when the client submits `POST /api/donors/refresh`, then the response is `200` with a new `accessToken` and a new `refreshToken`.
- AC2: Given a successful refresh, when the response is returned, then `donors.refresh_token` is replaced with the hash of the new refresh token and the old hash is no longer accepted.
- AC3: Given an invalid, malformed, or expired refresh token, when the client submits `POST /api/donors/refresh`, then the response is `401` with the message `Invalid refresh token`.
- AC4: Given a refresh token whose `principalType` is not `DONOR`, when the client submits `POST /api/donors/refresh`, then the response is `401` with the message `Invalid refresh token`.
- AC5: Given a refresh token whose subject does not match the donor stored against the token hash, when the client submits `POST /api/donors/refresh`, then the response is `401` with the message `Invalid refresh token`.
- AC6: Given a refresh token for a donor whose stored hash does not match, when the client submits `POST /api/donors/refresh`, then the response is `401` with the message `Invalid refresh token`.

**Traceability:** FR-DON-010, FR-DON-011  
**Endpoints:** `POST /api/donors/refresh`  
**Tests:** `tests/modules/donation/donor-auth/refresh.test.ts`

##### Scenario S-DON-004: Reuse of a rotated donor refresh token is rejected

**Given** a donor holds refresh token `R1`
**And** `R1` has already been used once and rotated to `R2`
**When** the client submits `POST /api/donors/refresh` with `R1`
**Then** the response is `401` with the message `Invalid refresh token`
**And** `donors.refresh_token` remains `hash(R2)`

**Traceability:** FR-DON-011  
**Tests:** `tests/modules/donation/donor-auth/refresh-reuse.test.ts`

---

#### US-DON-004: Donor logs out

**As a** donor
**I want** to end my session
**So that** my refresh token can no longer be used

**Acceptance criteria**

- AC1: Given an authenticated donor, when the client submits `POST /api/donors/logout`, then the response is `200` with `{ message: "Logged out successfully" }`.
- AC2: Given a successful logout, when the response is returned, then `donors.refresh_token` is set to `NULL` and an audit row with `action = LOGOUT` and `entityType = DONOR` is written.
- AC3: Given a successful logout, when the client submits `POST /api/donors/refresh` with the previously issued refresh token, then the response is `401`.
- AC4: Given a request to `POST /api/donors/logout` without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-DON-012  
**Endpoints:** `POST /api/donors/logout`  
**Tests:** `tests/modules/donation/donor-auth/logout.test.ts`

---

#### US-DON-005: Donor changes their password

**As a** donor
**I want** to change my password
**So that** I can keep my account secure

**Acceptance criteria**

- AC1: Given an authenticated donor and a correct current password, when the client submits `PATCH /api/donors/change-password` with a new password that satisfies the password policy, then the response is `200` with `{ message: "Password changed successfully" }`.
- AC2: Given a correct current password, when the change succeeds, then `donors.password_hash` is replaced with the hash of the new password and an audit row with `action = CHANGE_PASSWORD` and `entityType = DONOR` is written.
- AC3: Given an incorrect current password, when the client submits `PATCH /api/donors/change-password`, then the response is `400` with the message `Current password is incorrect` and no change is persisted.
- AC4: Given a new password that fails the password policy, when the request is validated, then the response is `400` with a validation error on the `newPassword` field.
- AC5: Given a request to `PATCH /api/donors/change-password` without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-DON-013, FR-DON-014  
**Endpoints:** `PATCH /api/donors/change-password`  
**Tests:** `tests/modules/donation/donor-auth/change-password.test.ts`

---

### Donor profile (`/api/donors`)

#### US-DON-006: Donor reads their own profile

**As a** donor
**I want** to read my own donor profile
**So that** I can confirm my contact details

**Acceptance criteria**

- AC1: Given an authenticated donor, when the client submits `GET /api/donors/me`, then the response is `200` with the donor profile (id, name, contactPerson, phone, email, donorType, notes, createdAt).
- AC2: Given the response for `GET /api/donors/me`, when the body is inspected, then it does not include `passwordHash` or `refreshToken`.
- AC3: Given a request to `GET /api/donors/me` without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-DON-015  
**Endpoints:** `GET /api/donors/me`  
**Tests:** `tests/modules/donation/donors/get-me.test.ts`

---

#### US-DON-007: Donor updates their own profile

**As a** donor
**I want** to update my own contact details
**So that** my profile stays current

**Acceptance criteria**

- AC1: Given an authenticated donor and a valid payload (`name`, `contactPerson`, `phone`, each optional), when the client submits `PATCH /api/donors/me` with at least one field, then the response is `200` with the updated donor profile.
- AC2: Given a successful update, when the response is returned, then an audit row with `action = UPDATE` and `entityType = DONOR` is written in the same transaction, with `oldValues` containing the previous donor record and `newValues` containing the updated donor record.
- AC3: Given a payload that fails validation (`name` or `contactPerson` shorter than 1 or longer than 255 characters, `phone` shorter than 5 or longer than 30 characters), when the request is validated, then the response is `400` with a validation error on the offending field.
- AC4: Given a request to `PATCH /api/donors/me` without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-DON-016, FR-DON-017  
**Endpoints:** `PATCH /api/donors/me`  
**Tests:** `tests/modules/donation/donors/update-me.test.ts`

---

#### US-DON-008: Admin or finance manager creates a donor

**As an** `ADMIN` or `FINANCE_MANAGER` user
**I want** to create a donor
**So that** an organization can record donations on the donor's behalf

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `FINANCE_MANAGER` user and a valid payload (`name`, `contactPerson`, `phone`, `email`, `password`, `donorType`, `currency`), when the user submits `POST /api/donors`, then the response is `201` with the created donor.
- AC2: Given a successful creation, when the response is returned, then the donor is created with `password_hash` holding the bcrypt hash of the password, and a `donor_accounts` row is created for the supplied `currency`.
- AC3: Given a successful creation, when the response is returned, then an audit row with `action = CREATE` and `entityType = DONOR` is written in the same transaction, and an audit row with `action = CREATE` and `entityType = DONOR_ACCOUNT` is written for the created account.
- AC4: Given an `email` that already belongs to another donor, when the request is processed, then the response is `409` with the message `Email already registered` and no donor is created.
- AC5: Given a `currency` omitted from the payload, when the creation succeeds, then `currency` defaults to `"USD"`.
- AC6: Given a payload that fails validation on any field, when the request is validated, then the response is `400` with a validation error on the offending field.
- AC7: Given a non-`ADMIN`, non-`FINANCE_MANAGER` authenticated staff user, when the user submits `POST /api/donors`, then the response is `403`.
- AC8: Given a donor principal, when the client submits `POST /api/donors`, then the response is `403`.

**Traceability:** FR-DON-018, FR-DON-019, FR-DON-020  
**Endpoints:** `POST /api/donors`  
**Tests:** `tests/modules/donation/donors/admin-create.test.ts`

##### Scenario S-DON-005: Admin creates a donor with a duplicate email is refused

**Given** an authenticated `ADMIN` user
**And** a donor already exists with `email = "existing@example.com"`
**When** the user submits `POST /api/donors` with `email = "existing@example.com"` and an otherwise valid payload
**Then** the response is `409` with the message `Email already registered`
**And** no donor is created
**And** no donor account is created
**And** no audit row is written

**Traceability:** FR-DON-020  
**Tests:** `tests/modules/donation/donors/admin-create-duplicate-email.test.ts`

---

#### US-DON-009: Admin or finance manager lists donors

**As an** `ADMIN` or `FINANCE_MANAGER` user
**I want** to list donors with search and pagination
**So that** I can browse the donor directory

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user, when the user submits `GET /api/donors` with no query parameters, then the response is `200` with `data` containing up to 20 donors and `meta` containing `{ page: 1, limit: 20, total, totalPages }`.
- AC2: Given the `search` query parameter, when the user submits `GET /api/donors?search=ahmed`, then `data` contains only donors whose searchable fields match `ahmed` and `meta.total` reflects the filtered count.
- AC3: Given a `search` shorter than 1 character or longer than 255 characters, when the request is validated, then the response is `400` with a validation error on the `search` field.
- AC4: Given a `page` and `limit` in the query, when the user submits `GET /api/donors?page=2&limit=10`, then `data` contains the second page of up to 10 donors and `meta.page` is `2`.
- AC5: Given a `limit` greater than 100, when the request is validated, then the response is `400` with a validation error on the `limit` field.
- AC6: Given an authenticated `FINANCE_MANAGER` user, when the user submits `GET /api/donors`, then the response is `200` with the same shape as the `ADMIN` response.
- AC7: Given a non-`ADMIN`, non-`FINANCE_MANAGER` authenticated staff user, when the user submits `GET /api/donors`, then the response is `403`.
- AC8: Given a donor principal, when the client submits `GET /api/donors`, then the response is `403`.
- AC9: Given the response for any item, when the body is inspected, then no item includes `passwordHash` or `refreshToken`.

**Traceability:** FR-DON-021  
**Endpoints:** `GET /api/donors`  
**Tests:** `tests/modules/donation/donors/list.test.ts`

---

#### US-DON-010: Admin or finance manager reads a single donor

**As an** `ADMIN` or `FINANCE_MANAGER` user
**I want** to read a single donor
**So that** I can view their details

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `FINANCE_MANAGER` user and an existing donor id, when the user submits `GET /api/donors/{donorId}`, then the response is `200` with the donor record.
- AC2: Given a `{donorId}` that does not correspond to any donor, when the request is processed, then the response is `404` with the message `Donor not found`.
- AC3: Given a `{donorId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `donorId` parameter.
- AC4: Given a non-`ADMIN`, non-`FINANCE_MANAGER` authenticated staff user, when the user submits `GET /api/donors/{donorId}`, then the response is `403`.
- AC5: Given a donor principal, when the client submits `GET /api/donors/{donorId}`, then the response is `403`.
- AC6: Given the response, when the body is inspected, then it does not include `passwordHash` or `refreshToken`.

**Traceability:** FR-DON-022  
**Endpoints:** `GET /api/donors/{donorId}`  
**Tests:** `tests/modules/donation/donors/get.test.ts`

---

#### US-DON-011: Admin or finance manager updates a donor

**As an** `ADMIN` or `FINANCE_MANAGER` user
**I want** to update a donor's profile, donor type, or notes
**So that** the donor's record stays accurate

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `FINANCE_MANAGER` user and an existing donor id, when the user submits `PATCH /api/donors/{donorId}` with at least one field (`name`, `contactPerson`, `phone`, `donorType`, `notes`), then the response is `200` with the updated donor.
- AC2: Given a successful update, when the response is returned, then an audit row with `action = UPDATE` and `entityType = DONOR` is written in the same transaction, with `oldValues` containing the previous donor record and `newValues` containing the updated donor record.
- AC3: Given a `{donorId}` that does not correspond to any donor, when the request is processed, then the response is `404` with the message `Donor not found`.
- AC4: Given a `donorType` that is not one of the `DonorType` enum values, when the request is validated, then the response is `400` with a validation error on the `donorType` field.
- AC5: Given a payload that fails validation on any field (`name` or `contactPerson` shorter than 1 or longer than 255 characters, `phone` that is not a valid Palestinian phone number, `notes` longer than 5000 characters), when the request is validated, then the response is `400` with a validation error on the offending field.
- AC6: Given a non-`ADMIN`, non-`FINANCE_MANAGER` authenticated staff user, when the user submits `PATCH /api/donors/{donorId}`, then the response is `403`.
- AC7: Given a donor principal, when the client submits `PATCH /api/donors/{donorId}`, then the response is `403`.

**Traceability:** FR-DON-023  
**Endpoints:** `PATCH /api/donors/{donorId}`  
**Tests:** `tests/modules/donation/donors/admin-update.test.ts`

---

### Donor accounts (`/api/donors/.../accounts`)

#### US-DON-012: Donor lists their own accounts

**As a** donor
**I want** to list my own donor accounts
**So that** I can see which currencies I have accounts in

**Acceptance criteria**

- AC1: Given an authenticated donor, when the client submits `GET /api/donors/me/accounts`, then the response is `200` with `data` containing up to 20 accounts and `meta` containing `{ page: 1, limit: 20, total, totalPages }`.
- AC2: Given the `status` query parameter, when the client submits `GET /api/donors/me/accounts?status=ACTIVE`, then `data` contains only accounts whose `status = ACTIVE` and `meta.total` reflects the filtered count.
- AC3: Given a `status` that is not one of the `DonorAccountStatus` enum values (`ACTIVE`, `SUSPENDED`, `CLOSED`), when the request is validated, then the response is `400` with a validation error on the `status` field.
- AC4: Given a `page` and `limit` in the query, when the client submits `GET /api/donors/me/accounts?page=2&limit=10`, then `data` contains the second page of up to 10 accounts and `meta.page` is `2`.
- AC5: Given a `limit` greater than 100, when the request is validated, then the response is `400` with a validation error on the `limit` field.
- AC6: Given a request to `GET /api/donors/me/accounts` without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-DON-024  
**Endpoints:** `GET /api/donors/me/accounts`  
**Tests:** `tests/modules/donation/donor-accounts/list-my.test.ts`

---

#### US-DON-013: Donor reads a single account of their own

**As a** donor
**I want** to read a single donor account
**So that** I can view its balance and donation count

**Acceptance criteria**

- AC1: Given an authenticated donor and an existing account id that belongs to the donor, when the client submits `GET /api/donors/me/accounts/{accountId}`, then the response is `200` with the account record.
- AC2: Given an `{accountId}` that belongs to a different donor, when the client submits `GET /api/donors/me/accounts/{accountId}`, then the response is `403` with the message `Forbidden`.
- AC3: Given an `{accountId}` that does not correspond to any account, when the client submits `GET /api/donors/me/accounts/{accountId}`, then the response is `404` with the message `Donor account not found`.
- AC4: Given an `{accountId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `accountId` parameter.
- AC5: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-DON-025  
**Endpoints:** `GET /api/donors/me/accounts/{accountId}`  
**Tests:** `tests/modules/donation/donor-accounts/get-my.test.ts`

##### Scenario S-DON-006: Donor reads an account belonging to another donor

**Given** an authenticated donor whose `id` is `10`
**And** a donor account `A1` whose `donorId = 11`
**When** the client submits `GET /api/donors/me/accounts/{A1}`
**Then** the response is `403` with the message `Forbidden`

**Traceability:** FR-DON-025  
**Tests:** `tests/modules/donation/donor-accounts/get-my-forbidden.test.ts`

---

#### US-DON-014: Donor creates a donor account in a currency

**As a** donor
**I want** to create a donor account in a currency
**So that** I can donate in that currency

**Acceptance criteria**

- AC1: Given an authenticated donor and a `currency` in `{"ILS", "USD", "JOD"}`, when the client submits `POST /api/donors/me/accounts`, then the response is `201` with the created account whose `status = ACTIVE`, `totalDonated = 0`, and `donationCount = 0`.
- AC2: Given a successful creation, when the response is returned, then an audit row with `action = CREATE` and `entityType = DONOR_ACCOUNT` is written in the same transaction.
- AC3: Given a `currency` that the donor already has an account in, when the client submits `POST /api/donors/me/accounts`, then the response is `409` with the message `An account for <currency> already exists` and no account is created.
- AC4: Given a `currency` that is not one of `ILS`, `USD`, `JOD`, when the request is validated, then the response is `400` with a validation error on the `currency` field.
- AC5: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-DON-026, FR-DON-027  
**Endpoints:** `POST /api/donors/me/accounts`  
**Tests:** `tests/modules/donation/donor-accounts/create-my.test.ts`

##### Scenario S-DON-007: Creating a donor account in an existing currency is refused

**Given** an authenticated donor
**And** the donor already has a `donor_accounts` row with `currency = "USD"`
**When** the client submits `POST /api/donors/me/accounts` with `currency = "USD"`
**Then** the response is `409` with the message `An account for USD already exists`
**And** no account is created
**And** no audit row is written

**Traceability:** FR-DON-027  
**Tests:** `tests/modules/donation/donor-accounts/create-my-duplicate-currency.test.ts`

---

#### US-DON-015: Donor closes their own account

**As a** donor
**I want** to close one of my donor accounts
**So that** I can no longer donate through it

**Acceptance criteria**

- AC1: Given an authenticated donor and an existing account id that belongs to the donor, when the client submits `PATCH /api/donors/me/accounts/{accountId}` with `status = CLOSED`, then the response is `200` with the updated account whose `status = CLOSED`.
- AC2: Given a successful close, when the response is returned, then an audit row with `action = UPDATE`, `entityType = DONOR_ACCOUNT`, `oldValues` containing the previous account record, and `newValues` containing the updated account record is written in the same transaction.
- AC3: Given an `{accountId}` that belongs to a different donor, when the client submits `PATCH /api/donors/me/accounts/{accountId}`, then the response is `403` with the message `Forbidden`.
- AC4: Given a payload whose `status` is not `CLOSED`, when the request is validated, then the response is `400` with a validation error on the `status` field.
- AC5: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-DON-028  
**Endpoints:** `PATCH /api/donors/me/accounts/{accountId}`  
**Tests:** `tests/modules/donation/donor-accounts/close-my.test.ts`

---

#### US-DON-016: Admin or finance manager lists accounts for a donor

**As an** `ADMIN` or `FINANCE_MANAGER` user
**I want** to list the accounts of a specific donor
**So that** I can review their currency accounts

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `FINANCE_MANAGER` user and an existing donor id, when the user submits `GET /api/donors/{donorId}/accounts`, then the response is `200` with `data` containing up to 20 accounts of that donor and `meta` containing `{ page: 1, limit: 20, total, totalPages }`.
- AC2: Given the `status` query parameter, when the user submits `GET /api/donors/{donorId}/accounts?status=ACTIVE`, then `data` contains only accounts whose `status = ACTIVE` and `meta.total` reflects the filtered count.
- AC3: Given a `{donorId}` that does not correspond to any donor, when the request is processed, then the response is `404` with the message `Donor not found`.
- AC4: Given a `{donorId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `donorId` parameter.
- AC5: Given a non-`ADMIN`, non-`FINANCE_MANAGER` authenticated staff user, when the user submits `GET /api/donors/{donorId}/accounts`, then the response is `403`.
- AC6: Given a donor principal, when the client submits `GET /api/donors/{donorId}/accounts`, then the response is `403`.

**Traceability:** FR-DON-029  
**Endpoints:** `GET /api/donors/{donorId}/accounts`  
**Tests:** `tests/modules/donation/donor-accounts/list-for-donor.test.ts`

---

#### US-DON-017: Admin or finance manager reads a single account of a donor

**As an** `ADMIN` or `FINANCE_MANAGER` user
**I want** to read a single account of a specific donor
**So that** I can view its details

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `FINANCE_MANAGER` user and an existing donor id and account id that belongs to that donor, when the user submits `GET /api/donors/{donorId}/accounts/{accountId}`, then the response is `200` with the account record.
- AC2: Given an `{accountId}` that does not belong to `{donorId}`, when the user submits `GET /api/donors/{donorId}/accounts/{accountId}`, then the response is `404` with the message `Donor account not found`.
- AC3: Given a `{donorId}` or `{accountId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the offending parameter.
- AC4: Given a non-`ADMIN`, non-`FINANCE_MANAGER` authenticated staff user, when the user submits `GET /api/donors/{donorId}/accounts/{accountId}`, then the response is `403`.
- AC5: Given a donor principal, when the client submits `GET /api/donors/{donorId}/accounts/{accountId}`, then the response is `403`.

**Traceability:** FR-DON-030  
**Endpoints:** `GET /api/donors/{donorId}/accounts/{accountId}`  
**Tests:** `tests/modules/donation/donor-accounts/get-for-donor.test.ts`

---

#### US-DON-018: Admin or finance manager updates a donor account

**As an** `ADMIN` or `FINANCE_MANAGER` user
**I want** to update a donor account's status or flag it
**So that** I can suspend or reactivate the account

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `FINANCE_MANAGER` user and an existing donor id and account id that belongs to that donor, when the user submits `PATCH /api/donors/{donorId}/accounts/{accountId}` with at least one of `status`, `flagged`, `flaggedReason`, then the response is `200` with the updated account.
- AC2: Given a `flagged = true` and no `status`, when the update succeeds, then the account's `status` is set to `SUSPENDED` and an audit row with `action = SUSPEND` and `entityType = DONOR_ACCOUNT` is written.
- AC3: Given a `flagged = false` and no `status`, when the update succeeds, then the account's `status` is set to `ACTIVE` and, when `flaggedReason` is not provided, `suspendedReason` is cleared to `null`; the audit row's `action` is `UPDATE`.
- AC4: Given a `status = SUSPENDED` or `status = CLOSED` and no `flagged`, when the update succeeds, then the account's `status` is set to the supplied value and the audit row's `action` is `SUSPEND` when the status is `SUSPENDED` or `UPDATE` otherwise.
- AC5: Given a `status` and `flagged` that conflict (`status = SUSPENDED` with `flagged = false`, or `status = ACTIVE` with `flagged = true`), when the request is validated, then the response is `400` with a validation error on the payload and the message `Account status conflicts with the flagged value`.
- AC6: Given an empty payload (`{}`), when the request is validated, then the response is `400` with the message `At least one account field must be provided`.
- AC7: Given a `flaggedReason` longer than 5000 characters, when the request is validated, then the response is `400` with a validation error on the `flaggedReason` field.
- AC8: Given an `{accountId}` that does not belong to `{donorId}`, when the user submits the request, then the response is `404` with the message `Donor account not found`.
- AC9: Given a non-`ADMIN`, non-`FINANCE_MANAGER` authenticated staff user, when the user submits the request, then the response is `403`.
- AC10: Given a donor principal, when the client submits the request, then the response is `403`.

**Traceability:** FR-DON-031, FR-DON-032, FR-DON-033  
**Endpoints:** `PATCH /api/donors/{donorId}/accounts/{accountId}`  
**Tests:** `tests/modules/donation/donor-accounts/update-for-donor.test.ts`

##### Scenario S-DON-008: Admin flags a donor account and it becomes suspended

**Given** an authenticated `ADMIN` user
**And** a donor account `A1` with `status = ACTIVE`
**When** the user submits `PATCH /api/donors/{donorId}/accounts/{A1}` with `flagged = true` and `flaggedReason = "Suspicious activity"`
**Then** the response is `200`
**And** `A1`'s `status` becomes `SUSPENDED`
**And** `A1`'s `suspendedReason` becomes `"Suspicious activity"`
**And** an audit row with `action = SUSPEND` and `entityType = DONOR_ACCOUNT` is written with `oldValues` and `newValues` capturing the account

**Traceability:** FR-DON-032  
**Tests:** `tests/modules/donation/donor-accounts/update-flag-suspend.test.ts`

##### Scenario S-DON-009: Admin unflags a donor account and it becomes active with the reason cleared

**Given** an authenticated `ADMIN` user
**And** a donor account `A1` with `status = SUSPENDED` and `suspendedReason = "Suspicious activity"`
**When** the user submits `PATCH /api/donors/{donorId}/accounts/{A1}` with `flagged = false`
**Then** the response is `200`
**And** `A1`'s `status` becomes `ACTIVE`
**And** `A1`'s `suspendedReason` becomes `null`
**And** an audit row with `action = UPDATE` and `entityType = DONOR_ACCOUNT` is written

**Traceability:** FR-DON-033  
**Tests:** `tests/modules/donation/donor-accounts/update-unflag-active.test.ts`

##### Scenario S-DON-010: Admin submits conflicting status and flagged values

**Given** an authenticated `ADMIN` user
**And** a donor account `A1`
**When** the user submits `PATCH /api/donors/{donorId}/accounts/{A1}` with `status = SUSPENDED` and `flagged = false`
**Then** the response is `400` with a validation error on the payload and the message `Account status conflicts with the flagged value`
**And** `A1` is unchanged
**And** no audit row is written

**Traceability:** FR-DON-031  
**Tests:** `tests/modules/donation/donor-accounts/update-conflicting-flags.test.ts`

---

### Donations (`/api/donations`)

#### US-DON-019: Donor creates a donation

**As a** donor
**I want** to create a donation with a monetary, item, and/or parcel pledge
**So that** the organization can receive my contribution

**Acceptance criteria**

- AC1: Given an authenticated donor and a valid payload (`projectId` optional, `note` optional, at least one of `monetary`, `items`, `parcels`), when the client submits `POST /api/donations`, then the response is `201` with the created donation whose `status = PENDING`.
- AC2: Given a successful creation, when the response is returned, then an audit row with `action = CREATE` and `entityType = DONATION` is written in the same transaction, with `projectId` set to the donation's `projectId` when non-null.
- AC3: Given a `monetary` object, when the creation succeeds, then a `donation_monetaries` row is created with `status = PENDING` and `donorAccountId` set to the supplied donor account.
- AC4: Given an `items` array, when the creation succeeds, then a `donation_items` row is created per entry with `status = PENDING`.
- AC5: Given a `parcels` array, when the creation succeeds, then a `donation_parcels` row is created per entry with `status = PENDING`.
- AC6: Given a `monetary.donorAccountId` that does not correspond to any donor account, when the request is processed, then the response is `404` with the message `Donor account not found`.
- AC7: Given a `monetary.donorAccountId` that belongs to a different donor, when the request is processed, then the response is `403` with the message `Forbidden`.
- AC8: Given a `monetary.donorAccountId` whose account has `status != ACTIVE`, when the request is processed, then the response is `400` with the message `Only active donor accounts can be used for monetary donations`.
- AC9: Given a payload with no `monetary`, no `items`, and no `parcels`, when the request is validated, then the response is `400` with a validation error and the message `A donation must include money, items, or parcels`.
- AC10: Given a `monetary.amount` that is zero or negative, when the request is validated, then the response is `400` with a validation error on the `monetary.amount` field.
- AC11: Given an `items` entry whose `quantity` is zero or negative, when the request is validated, then the response is `400` with a validation error on the offending `quantity` field.
- AC12: Given a `parcels` entry whose `quantity` is not a positive integer, when the request is validated, then the response is `400` with a validation error on the offending `quantity` field.
- AC13: Given a `note` longer than 5000 characters, when the request is validated, then the response is `400` with a validation error on the `note` field.
- AC14: Given an authenticated staff user, when the user submits `POST /api/donations`, then the response is `403` (the route is donor-principal only).

**Traceability:** FR-DON-034, FR-DON-035, FR-DON-036, FR-DON-037, FR-DON-038, FR-DON-039, FR-DON-040  
**Endpoints:** `POST /api/donations`  
**Tests:** `tests/modules/donation/donations/create.test.ts`

##### Scenario S-DON-011: Donor creates a donation with a donor account that belongs to another donor

**Given** an authenticated donor whose `id` is `10`
**And** a donor account `A1` whose `donorId = 11`
**When** the client submits `POST /api/donations` with `monetary = { amount: 100, donorAccountId: A1 }`
**Then** the response is `403` with the message `Forbidden`
**And** no donation is created
**And** no audit row is written

**Traceability:** FR-DON-040  
**Tests:** `tests/modules/donation/donations/create-foreign-account.test.ts`

##### Scenario S-DON-012: Donor creates a donation with a closed donor account

**Given** an authenticated donor
**And** a donor account `A1` that belongs to the donor with `status = CLOSED`
**When** the client submits `POST /api/donations` with `monetary = { amount: 100, donorAccountId: A1 }`
**Then** the response is `400` with the message `Only active donor accounts can be used for monetary donations`
**And** no donation is created
**And** no audit row is written

**Traceability:** FR-DON-039  
**Tests:** `tests/modules/donation/donations/create-inactive-account.test.ts`

##### Scenario S-DON-013: Donor creates a donation with mixed detail kinds

**Given** an authenticated donor
**And** a donor account `A1` with `status = ACTIVE` and `currency = "USD"`
**And** an item `I1` and a parcel template `P1`
**When** the client submits `POST /api/donations` with `monetary = { amount: 100, donorAccountId: A1 }`, `items = [{ itemId: I1, quantity: 5 }]`, and `parcels = [{ parcelTemplateId: P1, quantity: 2 }]`
**Then** the response is `201`
**And** the donation is created with `status = PENDING`
**And** one `donation_monetaries` row, one `donation_items` row, and one `donation_parcels` row are created, each with `status = PENDING`

**Traceability:** FR-DON-034, FR-DON-036, FR-DON-037, FR-DON-038  
**Tests:** `tests/modules/donation/donations/create-mixed-detail.test.ts`

---

#### US-DON-020: Donor lists their own donations

**As a** donor
**I want** to list my own donations with filters and pagination
**So that** I can track their status

**Acceptance criteria**

- AC1: Given an authenticated donor, when the client submits `GET /api/donations/my-donations` with no query parameters, then the response is `200` with `data` containing up to 20 of the donor's donations and `meta` containing `{ page: 1, limit: 20, total, totalPages }`.
- AC2: Given the `status` query parameter, when the client submits `GET /api/donations/my-donations?status=PENDING`, then `data` contains only the donor's donations with `status = PENDING` and `meta.total` reflects the filtered count.
- AC3: Given a `status` that is not one of the `DonationStatus` enum values (`PENDING`, `PARTIAL`, `COMPLETED`, `CANCELLED`), when the request is validated, then the response is `400` with a validation error on the `status` field.
- AC4: Given the `search` query parameter, when the client submits `GET /api/donations/my-donations?search=ramadan`, then `data` contains only the donor's donations whose searchable fields match `ramadan`.
- AC5: Given a `search` shorter than 1 character or longer than 5000 characters, when the request is validated, then the response is `400` with a validation error on the `search` field.
- AC6: Given a `page` and `limit` in the query, when the client submits `GET /api/donations/my-donations?page=2&limit=10`, then `data` contains the second page of up to 10 donations and `meta.page` is `2`.
- AC7: Given a `limit` greater than 100, when the request is validated, then the response is `400` with a validation error on the `limit` field.
- AC8: Given an authenticated staff user, when the user submits `GET /api/donations/my-donations`, then the response is `403` (the route is donor-principal only).
- AC9: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-DON-041  
**Endpoints:** `GET /api/donations/my-donations`  
**Tests:** `tests/modules/donation/donations/my-donations.test.ts`

---

#### US-DON-021: Donor cancels their own pending donation

**As a** donor
**I want** to cancel my own pending donation
**So that** I can withdraw it before it is received

**Acceptance criteria**

- AC1: Given an authenticated donor and a donation owned by the caller with `status = PENDING`, when the client submits `PATCH /api/donations/{donationId}/cancel`, then the response is `200` with the updated donation whose `status = CANCELLED`.
- AC2: Given a successful cancellation, when the response is returned, then in a single database transaction: the donation's pending `donation_monetaries` row (if any) is set to `status = CANCELLED`, the pending `donation_items` rows are set to `status = CANCELLED`, the pending `donation_parcels` rows are set to `status = CANCELLED`, the donation's status is recalculated to `CANCELLED` (when all detail rows are cancelled), and an audit row with `action = CANCEL` and `entityType = DONATION` is written with `oldValues` and `newValues` containing the donation.
- AC3: Given a donation whose `status` is not `PENDING`, when the client submits `PATCH /api/donations/{donationId}/cancel`, then the response is `400` with the message `Only pending donations can be cancelled`.
- AC4: Given a donation that belongs to a different donor, when the client submits `PATCH /api/donations/{donationId}/cancel`, then the response is `403` with the message `Forbidden`.
- AC5: Given a `{donationId}` that does not correspond to any donation, when the request is processed, then the response is `404` with the message `Donation not found`.
- AC6: Given an authenticated staff user, when the user submits `PATCH /api/donations/{donationId}/cancel`, then the response is `403` (the route is donor-principal only).
- AC7: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-DON-042, FR-DON-043  
**Endpoints:** `PATCH /api/donations/{donationId}/cancel`  
**Tests:** `tests/modules/donation/donations/cancel.test.ts`

##### Scenario S-DON-014: Donor cancels a donation whose detail rows are already partially received

**Given** an authenticated donor
**And** a donation owned by the caller with `status = PARTIAL` (one detail received, one pending)
**When** the client submits `PATCH /api/donations/{donationId}/cancel`
**Then** the response is `400` with the message `Only pending donations can be cancelled`
**And** the donation is unchanged
**And** no detail rows are cancelled
**And** no audit row is written

**Traceability:** FR-DON-043  
**Tests:** `tests/modules/donation/donations/cancel-non-pending.test.ts`

##### Scenario S-DON-015: Donor cancels a pending donation and all detail rows become cancelled

**Given** an authenticated donor
**And** a donation owned by the caller with `status = PENDING`
**And** the donation has one pending `donation_monetaries` row, one pending `donation_items` row, and one pending `donation_parcels` row
**When** the client submits `PATCH /api/donations/{donationId}/cancel`
**Then** the response is `200`
**And** the donation's `status` becomes `CANCELLED`
**And** all three detail rows have `status = CANCELLED`
**And** an audit row with `action = CANCEL` and `entityType = DONATION` is written with `oldValues` and `newValues` containing the donation

**Traceability:** FR-DON-042  
**Tests:** `tests/modules/donation/donations/cancel-all-detail.test.ts`

---

#### US-DON-022: Admin lists all donations

**As an** `ADMIN` user
**I want** to list all donations with filters and pagination
**So that** I can review the donation registry

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user, when the user submits `GET /api/donations` with no query parameters, then the response is `200` with `data` containing up to 20 donations and `meta` containing `{ page: 1, limit: 20, total, totalPages }`.
- AC2: Given the `status` query parameter, when the user submits `GET /api/donations?status=PENDING`, then `data` contains only donations with `status = PENDING` and `meta.total` reflects the filtered count.
- AC3: Given the `search` query parameter, when the user submits `GET /api/donations?search=ahmed`, then `data` contains only donations whose searchable fields match `ahmed`.
- AC4: Given a `page` and `limit` in the query, when the user submits `GET /api/donations?page=2&limit=10`, then `data` contains the second page of up to 10 donations and `meta.page` is `2`.
- AC5: Given a `limit` greater than 100, when the request is validated, then the response is `400` with a validation error on the `limit` field.
- AC6: Given a non-`ADMIN` authenticated staff user, when the user submits `GET /api/donations`, then the response is `403`.
- AC7: Given a donor principal, when the client submits `GET /api/donations`, then the response is `403`.
- AC8: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-DON-044  
**Endpoints:** `GET /api/donations`  
**Tests:** `tests/modules/donation/donations/list-all.test.ts`

---

#### US-DON-023: Admin lists donations for a specific donor

**As an** `ADMIN` user
**I want** to list donations for a specific donor
**So that** I can review a donor's donation history

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and an existing donor id, when the user submits `GET /api/donations/donor/{donorId}`, then the response is `200` with `data` containing up to 20 of that donor's donations and `meta` containing `{ page: 1, limit: 20, total, totalPages }`.
- AC2: Given the `status` query parameter, when the user submits `GET /api/donations/donor/{donorId}?status=PENDING`, then `data` contains only that donor's donations with `status = PENDING`.
- AC3: Given the `search` query parameter, when the user submits `GET /api/donations/donor/{donorId}?search=ramadan`, then `data` contains only that donor's donations whose searchable fields match `ramadan`.
- AC4: Given a `{donorId}` that does not correspond to any donor, when the request is processed, then the response is `404` with the message `Donor not found`.
- AC5: Given a `{donorId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `donorId` parameter.
- AC6: Given a non-`ADMIN` authenticated staff user, when the user submits `GET /api/donations/donor/{donorId}`, then the response is `403`.
- AC7: Given a donor principal, when the client submits `GET /api/donations/donor/{donorId}`, then the response is `403`.

**Traceability:** FR-DON-045  
**Endpoints:** `GET /api/donations/donor/{donorId}`  
**Tests:** `tests/modules/donation/donations/list-by-donor.test.ts`

---

#### US-DON-024: Donor or admin reads a single donation

**As a** donor or `ADMIN` user
**I want** to read a single donation
**So that** I can view its details

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and an existing donation id, when the user submits `GET /api/donations/{donationId}`, then the response is `200` with the donation record including its monetary, item, and parcel detail rows.
- AC2: Given an authenticated donor and a donation owned by the caller, when the client submits `GET /api/donations/{donationId}`, then the response is `200` with the donation record.
- AC3: Given an authenticated donor and a donation owned by a different donor, when the client submits `GET /api/donations/{donationId}`, then the response is `403` with the message `Forbidden`.
- AC4: Given a `{donationId}` that does not correspond to any donation, when the request is processed, then the response is `404` with the message `Donation not found`.
- AC5: Given a `{donationId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `donationId` parameter.
- AC6: Given a non-`ADMIN` authenticated staff user, when the user submits `GET /api/donations/{donationId}`, then the response is `403`.
- AC7: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-DON-046
**Endpoints:** `GET /api/donations/{donationId}`
**Tests:** `tests/modules/donation/donations/get.test.ts`

---

#### US-DON-025: Admin or inventory manager lists inventory donations

**As an** `ADMIN` or `INVENTORY_MANAGER` user
**I want** to list donations that have inventory pledges
**So that** I can process them

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `INVENTORY_MANAGER` user, when the user submits `GET /api/donations/inventory` with no query parameters, then the response is `200` with `data` containing up to 20 inventory donations and `meta` containing `{ page: 1, limit: 20, total, totalPages }`.
- AC2: Given the `status` query parameter, when the user submits `GET /api/donations/inventory?status=PENDING`, then `data` contains only inventory donations with `status = PENDING`.
- AC3: Given the `search` query parameter, when the user submits `GET /api/donations/inventory?search=rice`, then `data` contains only inventory donations whose searchable fields match `rice`.
- AC4: Given a `page` and `limit` in the query, when the user submits `GET /api/donations/inventory?page=2&limit=10`, then `data` contains the second page of up to 10 donations and `meta.page` is `2`.
- AC5: Given a non-`ADMIN`, non-`INVENTORY_MANAGER` authenticated staff user, when the user submits `GET /api/donations/inventory`, then the response is `403`.
- AC6: Given a donor principal, when the client submits `GET /api/donations/inventory`, then the response is `403`.
- AC7: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-DON-047  
**Endpoints:** `GET /api/donations/inventory`  
**Tests:** `tests/modules/donation/donations/list-inventory.test.ts`

---

#### US-DON-026: Admin or finance manager lists financial donations

**As an** `ADMIN` or `FINANCE_MANAGER` user
**I want** to list donations that have monetary pledges
**So that** I can process them

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `FINANCE_MANAGER` user, when the user submits `GET /api/donations/financial` with no query parameters, then the response is `200` with `data` containing up to 20 financial donations and `meta` containing `{ page: 1, limit: 20, total, totalPages }`.
- AC2: Given the `status` query parameter, when the user submits `GET /api/donations/financial?status=PENDING`, then `data` contains only financial donations with `status = PENDING`.
- AC3: Given the `search` query parameter, when the user submits `GET /api/donations/financial?search=ahmed`, then `data` contains only financial donations whose searchable fields match `ahmed`.
- AC4: Given a `page` and `limit` in the query, when the user submits `GET /api/donations/financial/donations?page=2&limit=10`, then `data` contains the second page of up to 10 donations and `meta.page` is `2`.
- AC5: Given a non-`ADMIN`, non-`FINANCE_MANAGER` authenticated staff user, when the user submits `GET /api/donations/financial`, then the response is `403`.
- AC6: Given a donor principal, when the client submits `GET /api/donations/financial`, then the response is `403`.
- AC7: Given a request without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-DON-048  
**Endpoints:** `GET /api/donations/financial`  
**Tests:** `tests/modules/donation/donations/list-financial.test.ts`

---

#### US-DON-027: Finance manager receives a financial donation

**As an** `ADMIN` or `FINANCE_MANAGER` user
**I want** to receive a financial donation into a financial account
**So that** the account balance increases and the donor account tracks the contribution

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `FINANCE_MANAGER` user, a donation with a pending monetary pledge, and a valid payload (`destinationAccountId`), when the user submits `PATCH /api/donations/{donationId}/receive/financial`, then the response is `200` with the updated donation whose `status` reflects the receipt.
- AC2: Given a successful receipt, when the response is returned, then in a single database transaction: the destination financial account is locked with `SELECT … FOR UPDATE`, the destination account is validated to exist, be active, and match the donor account's currency, the donation's pending `donation_monetaries` row is set to `status = RECEIVED`, if the donation has a `projectId` then a `project_funds` row is upserted for the `(projectId, destinationAccountId)` pair, a `financial_transactions` row is created with `transactionType = PROJECT_DESIGNATED_DONATION` when a project fund exists or `DONATION` otherwise, with `amount = donation.monetary.amount`, `currency = donation.monetary.donorAccount.currency`, `destinationAccountId`, `projectFundId` (when a fund exists), `donationId`, and `createdById = acting user`, the fund is touched when it exists, the donor account is updated with the donation amount and the current timestamp (and `firstDonationAt` when previously `null`), the donation's status is recalculated, and an audit row with `action = RECEIVE` and `entityType = MONETARY_DONATION` is written with `oldValues` and `newValues` capturing the donation, donor account, destination account, project fund, and financial transaction before and after.
- AC3: Given a donation whose `status = CANCELLED`, when the user submits `PATCH /api/donations/{donationId}/receive/financial`, then the response is `400` with the message `The donation has been cancelled`.
- AC4: Given a donation with no monetary pledge, when the user submits `PATCH /api/donations/{donationId}/receive/financial`, then the response is `400` with the message `This donation has no monetary pledge`.
- AC5: Given a donation whose monetary pledge `status = CANCELLED`, when the user submits the request, then the response is `400` with the message `The donation has been cancelled`.
- AC6: Given a donation whose monetary pledge `status != PENDING`, when the user submits the request, then the response is `400` with the message `The monetary pledge has already been processed`.
- AC7: Given a donation whose donor account `status != ACTIVE`, when the user submits the request, then the response is `400` with the message `The donor account is not active`.
- AC8: Given a `destinationAccountId` that does not correspond to any financial account, when the user submits the request, then the response is `404` with the message `Financial account not found`.
- AC9: Given a destination financial account whose `isActive = false`, when the user submits the request, then the response is `400` with the message `Destination financial account is inactive`.
- AC10: Given a destination financial account whose `currency` does not match the donor account's `currency`, when the user submits the request, then the response is `400` with the message `The destination account currency must match the donor account currency`.
- AC11: Given a donation whose `projectId` is non-null, when the receipt succeeds, then the created financial transaction has `transactionType = PROJECT_DESIGNATED_DONATION` and a `project_fund_id` linking the project and the destination account.
- AC12: Given a donation whose `projectId` is `null`, when the receipt succeeds, then the created financial transaction has `transactionType = DONATION` and no `project_fund_id`.
- AC13: Given a `destinationAccountId` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `destinationAccountId` field.
- AC14: Given a non-`ADMIN`, non-`FINANCE_MANAGER` authenticated staff user, when the user submits the request, then the response is `403`.
- AC15: Given a donor principal, when the client submits the request, then the response is `403`.
- AC16: Given a `{donationId}` that does not correspond to any donation, when the request is processed, then the response is `404` with the message `Donation not found`.

**Traceability:** FR-DON-049, FR-DON-050, FR-DON-051, FR-DON-052, FR-DON-053, FR-DON-054, FR-DON-055  
**Endpoints:** `PATCH /api/donations/{donationId}/receive/financial`  
**Tests:** `tests/modules/donation/donations/receive-financial.test.ts`

##### Scenario S-DON-016: Receiving a financial donation with a matching currency and an existing project fund

**Given** an authenticated `FINANCE_MANAGER` user
**And** a donation with `projectId = PR1` and a pending monetary pledge of `100 USD`
**And** the donor account has `currency = "USD"` and `status = ACTIVE`
**And** a destination financial account `A1` with `currency = "USD"`, `isActive = true`, and `balance = 500`
**And** a `project_funds` row `F1` exists for `(PR1, A1)`
**When** the user submits `PATCH /api/donations/{donationId}/receive/financial` with `destinationAccountId = A1`
**Then** the response is `200`
**And** `A1`'s `balance` becomes 600
**And** `F1`'s `allocatedBalance`, `totalReceived`, and `totalSpent` are recalculated to reflect the 100 addition
**And** a `financial_transactions` row is created with `transactionType = PROJECT_DESIGNATED_DONATION`, `amount = 100`, `currency = "USD"`, `destinationAccountId = A1`, `projectFundId = F1`, `donationId = <donation>`, and `createdById = <acting user>`
**And** the donation's monetary pledge `status = RECEIVED`
**And** the donation's `status` is recalculated
**And** the donor account's `totalDonated` is incremented by 100, `lastDonationAt` is set to the current timestamp, `donationCount` is incremented by 1, and `firstDonationAt` is set when previously `null`
**And** an audit row with `action = RECEIVE`, `entityType = MONETARY_DONATION`, and `projectId = PR1` is written with `oldValues` and `newValues` capturing the donation, donor account, destination account, project fund, and financial transaction before and after

**Traceability:** FR-DON-049, FR-DON-050, FR-DON-051, FR-DON-052, FR-DON-053  
**Tests:** `tests/modules/donation/donations/receive-financial-project-designated.test.ts`

##### Scenario S-DON-017: Receiving a financial donation with no project creates a plain DONATION transaction

**Given** an authenticated `ADMIN` user
**And** a donation with `projectId = null` and a pending monetary pledge of `100 USD`
**And** a destination financial account `A1` with `currency = "USD"` and `isActive = true`
**When** the user submits `PATCH /api/donations/{donationId}/receive/financial` with `destinationAccountId = A1`
**Then** the response is `200`
**And** a `financial_transactions` row is created with `transactionType = DONATION`, `amount = 100`, `currency = "USD"`, `destinationAccountId = A1`, no `projectFundId`, `donationId = <donation>`, and `createdById = <acting user>`
**And** no `project_funds` row is created or touched
**And** the audit row's `projectId` is `null` (no `projectId` field set)

**Traceability:** FR-DON-054, FR-DON-055  
**Tests:** `tests/modules/donation/donations/receive-financial-plain.test.ts`

##### Scenario S-DON-018: Receiving a financial donation with a mismatched currency is refused

**Given** an authenticated `ADMIN` user
**And** a donation with a pending monetary pledge whose donor account has `currency = "USD"`
**And** a destination financial account `A1` with `currency = "ILS"` and `isActive = true`
**When** the user submits `PATCH /api/donations/{donationId}/receive/financial` with `destinationAccountId = A1`
**Then** the response is `400` with the message `The destination account currency must match the donor account currency`
**And** no financial transaction is created
**And** no donation status change occurs
**And** `A1`'s balance is unchanged

**Traceability:** FR-DON-053  
**Tests:** `tests/modules/donation/donations/receive-financial-currency-mismatch.test.ts`

---

#### US-DON-028: Inventory manager receives an inventory donation

**As an** `ADMIN` or `INVENTORY_MANAGER` user
**I want** to receive an inventory donation into a destination inventory
**So that** the inventory stock increases and the project parcel allocations are updated

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `INVENTORY_MANAGER` user, a donation with pending item and/or parcel pledges, and a valid payload (`destinationInventoryId`, optional `projectId`), when the user submits `PATCH /api/donations/{donationId}/receive/inventory`, then the response is `200` with the updated donation whose `status` reflects the receipt.
- AC2: Given a successful receipt, when the response is returned, then in a single database transaction: the destination inventory is validated to exist and be active, the donation's pending `donation_items` rows are set to `status = RECEIVED` (when there are any), the donation's pending `donation_parcels` rows are set to `status = RECEIVED` (when there are any), if `projectId` is provided then the project is validated to exist and not be `CANCELLED` or `COMPLETED` and each pledged parcel is validated to be configured in the project with a `project_parcels` row that is not `CANCELLED` or `COMPLETED`, an `inventory_transactions` row of type `DONATION` is created with `donationId`, `destinationInventoryId`, optional `projectId`, `createdById`, and its item and parcel lines, the destination inventory's item stock is upserted and incremented for each pledged item, the destination inventory's parcel stock is upserted and incremented for each pledged parcel, each project parcel's allocation is updated with the received quantity when a project is selected, the project's status is set to `ACTIVE` when a project is selected, the donation's status is recalculated, and one audit row per inventory donation detail kind (`ITEM_DONATION` when the donation has item pledges, `PARCEL_DONATION` when the donation has parcel pledges) is written with `action = RECEIVE` and `oldValues`/`newValues` capturing the donation, inventory, project parcels, and inventory transaction before and after.
- AC3: Given a donation whose `status = CANCELLED`, when the user submits `PATCH /api/donations/{donationId}/receive/inventory`, then the response is `400` with the message `The donation has been cancelled`.
- AC4: Given a donation whose inventory pledges are all `CANCELLED`, when the user submits the request, then the response is `400` with the message `The donation has been cancelled`.
- AC5: Given a donation with no inventory pledges, when the user submits the request, then the response is `400` with the message `This donation has no inventory pledges`.
- AC6: Given a donation whose inventory pledges are not all `PENDING`, when the user submits the request, then the response is `400` with the message `All inventory pledges must be pending before they can be received`.
- AC7: Given a `destinationInventoryId` that does not correspond to any inventory, when the user submits the request, then the response is `404` with the message `Destination inventory not found`.
- AC8: Given a destination inventory whose `isActive = false`, when the user submits the request, then the response is `400` with the message `Destination inventory is inactive`.
- AC9: Given a `data.projectId` and a `donation.projectId` that differ, when the user submits the request, then the response is `400` with the message `The selected project does not match the donation project`.
- AC10: Given a `projectId` that does not correspond to any project, when the user submits the request, then the response is `404` with the message `Project not found`.
- AC11: Given a project whose `status` is `CANCELLED` or `COMPLETED`, when the user submits the request with that project, then the response is `400` with the message `Inventory cannot be allocated to a completed or cancelled project`.
- AC12: Given a pledged parcel that is not configured for the selected project, when the user submits the request, then the response is `400` with the message `A pledged parcel is not configured for the selected project`.
- AC13: Given a project parcel whose `status` is `CANCELLED` or `COMPLETED`, when the user submits the request, then the response is `400` with the message `A pledged parcel cannot receive inventory for the selected project`.
- AC14: Given a `destinationInventoryId` that is not a positive integer string or a `projectId` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the offending field.
- AC15: Given a non-`ADMIN`, non-`INVENTORY_MANAGER` authenticated staff user, when the user submits the request, then the response is `403`.
- AC16: Given a donor principal, when the client submits the request, then the response is `403`.
- AC17: Given a `{donationId}` that does not correspond to any donation, when the request is processed, then the response is `404` with the message `Donation not found`.

**Traceability:** FR-DON-056, FR-DON-057, FR-DON-058, FR-DON-059, FR-DON-060, FR-DON-061, FR-DON-062, FR-DON-063, FR-DON-064, FR-DON-065  
**Endpoints:** `PATCH /api/donations/{donationId}/receive/inventory`  
**Tests:** `tests/modules/donation/donations/receive-inventory.test.ts`

##### Scenario S-DON-019: Receiving an inventory donation with both item and parcel pledges

**Given** an authenticated `INVENTORY_MANAGER` user
**And** a donation with one pending `donation_items` row and one pending `donation_parcels` row
**And** a destination inventory `I1` with `isActive = true`
**When** the user submits `PATCH /api/donations/{donationId}/receive/inventory` with `destinationInventoryId = I1` and no `projectId`
**Then** the response is `200`
**And** the donation's item and parcel pledges are set to `status = RECEIVED`
**And** an `inventory_transactions` row is created with `transactionType = DONATION`, `donationId = <donation>`, `destinationInventoryId = I1`, `createdById = <acting user>`, and the item and parcel lines from the pledges
**And** `I1`'s item stock is incremented by the pledged quantity
**And** `I1`'s parcel stock is incremented by the pledged quantity
**And** the donation's `status` is recalculated
**And** one audit row with `action = RECEIVE`, `entityType = ITEM_DONATION`, and one audit row with `action = RECEIVE`, `entityType = PARCEL_DONATION`, are written with `oldValues` and `newValues` capturing the donation, inventory, and inventory transaction before and after

**Traceability:** FR-DON-056, FR-DON-057, FR-DON-058, FR-DON-059, FR-DON-060
**Tests:** `tests/modules/donation/donations/receive-inventory-mixed.test.ts`

##### Scenario S-DON-020: Receiving an inventory donation with a project marks the project as ACTIVE and updates the project parcel allocations

**Given** an authenticated `INVENTORY_MANAGER` user
**And** a donation with one pending `donation_parcels` row for parcel template `P1`
**And** a project `PR1` with `status = DRAFT` and a `project_parcels` row for `P1` with `status = PENDING`
**And** a destination inventory `I1` with `isActive = true`
**When** the user submits `PATCH /api/donations/{donationId}/receive/inventory` with `destinationInventoryId = I1` and `projectId = PR1`
**Then** the response is `200`
**And** `PR1`'s `status` becomes `ACTIVE`
**And** the `project_parcels` row for `(PR1, P1)` has its allocation for `I1` incremented by the pledged quantity
**And** `I1`'s parcel stock for `P1` is incremented by the pledged quantity
**And** the audit rows include `projectId = PR1` in the `oldValues`/`newValues` context

**Traceability:** FR-DON-061, FR-DON-062, FR-DON-063  
**Tests:** `tests/modules/donation/donations/receive-inventory-project.test.ts`

##### Scenario S-DON-021: Receiving an inventory donation when the selected project does not match the donation's project is refused

**Given** an authenticated `ADMIN` user
**And** a donation with `projectId = PR1`
**And** a destination inventory `I1`
**When** the user submits `PATCH /api/donations/{donationId}/receive/inventory` with `destinationInventoryId = I1` and `projectId = PR2`
**Then** the response is `400` with the message `The selected project does not match the donation project`
**And** no inventory transaction is created
**And** no stock changes are applied
**And** no audit row is written

**Traceability:** FR-DON-062
**Tests:** `tests/modules/donation/donations/receive-inventory-project-mismatch.test.ts`

##### Scenario S-DON-022: Receiving an inventory donation when a pledged parcel is not configured for the project is refused

**Given** an authenticated `ADMIN` user
**And** a donation with one pending `donation_parcels` row for parcel template `P1`
**And** a project `PR1` that has no `project_parcels` row for `P1`
**And** a destination inventory `I1`
**When** the user submits `PATCH /api/donations/{donationId}/receive/inventory` with `destinationInventoryId = I1` and `projectId = PR1`
**Then** the response is `400` with the message `A pledged parcel is not configured for the selected project`
**And** no inventory transaction is created
**And** no stock changes are applied
**And** no audit row is written

**Traceability:** FR-DON-064  
**Tests:** `tests/modules/donation/donations/receive-inventory-unconfigured-parcel.test.ts`

##### Scenario S-DON-023: Receiving an inventory donation with a non-pending pledge is refused

**Given** an authenticated `ADMIN` user
**And** a donation with one `donation_items` row whose `status = RECEIVED` and one `donation_items` row whose `status = PENDING`
**And** a destination inventory `I1`
**When** the user submits `PATCH /api/donations/{donationId}/receive/inventory` with `destinationInventoryId = I1`
**Then** the response is `400` with the message `All inventory pledges must be pending before they can be received`
**And** no inventory transaction is created
**And** no stock changes are applied
**And** no audit row is written

**Traceability:** FR-DON-060  
**Tests:** `tests/modules/donation/donations/receive-inventory-non-pending.test.ts`

---

## 3.9.2 Scenarios for complex flows (Given/When/Then)

| Scenario | Parent story | Summary |
|---|---|---|
| S-DON-001 | US-DON-001 | Registering with a duplicate email is refused |
| S-DON-002 | US-DON-001 | Registering creates a donor account for the default currency |
| S-DON-003 | US-DON-002 | Failed donor login writes an audit row without a donor context |
| S-DON-004 | US-DON-003 | Reuse of a rotated donor refresh token is rejected |
| S-DON-005 | US-DON-008 | Admin creates a donor with a duplicate email is refused |
| S-DON-006 | US-DON-013 | Donor reads an account belonging to another donor |
| S-DON-007 | US-DON-014 | Creating a donor account in an existing currency is refused |
| S-DON-008 | US-DON-018 | Admin flags a donor account and it becomes suspended |
| S-DON-009 | US-DON-018 | Admin unfags a donor account and it becomes active with the reason cleared |
| S-DON-010 | US-DON-018 | Admin submits conflicting status and flagged values |
| S-DON-011 | US-DON-019 | Donor creates a donation with a donor account that belongs to another donor |
| S-DON-012 | US-DON-019 | Donor creates a donation with a closed donor account |
| S-DON-013 | US-DON-019 | Donor creates a donation with mixed detail kinds |
| S-DON-014 | US-DON-021 | Donor cancels a donation whose detail rows are already partially received |
| S-DON-015 | US-DON-021 | Donor cancels a pending donation and all detail rows become cancelled |
| S-DON-016 | US-DON-027 | Receiving a financial donation with a matching currency and an existing project fund |
| S-DON-017 | US-DON-027 | Receiving a financial donation with no project creates a plain DONATION transaction |
| S-DON-018 | US-DON-027 | Receiving a financial donation with a mismatched currency is refused |
| S-DON-019 | US-DON-028 | Receiving an inventory donation with both item and parcel pledges |
| S-DON-020 | US-DON-028 | Receiving an inventory donation with a project marks the project as ACTIVE and updates the project parcel allocations |
| S-DON-021 | US-DON-028 | Receiving an inventory donation when the selected project does not match the donation's project is refused |
| S-DON-022 | US-DON-028 | Receiving an inventory donation when a pledged parcel is not configured for the project is refused |
| S-DON-023 | US-DON-028 | Receiving an inventory donation with a non-pending pledge is refused |

---

## 3.9.3 Traceability Table (FR-ID ↔ story ↔ endpoint ↔ test)

| FR-ID | Story | Endpoints | Tests |
|---|---|---|---|
| FR-DON-001 | US-DON-001 | `POST /api/donors/register` | `tests/modules/donation/donor-auth/register.test.ts` |
| FR-DON-002 | US-DON-001 | `POST /api/donors/register` | `tests/modules/donation/donor-auth/register.test.ts` |
| FR-DON-003 | US-DON-001 | `POST /api/donors/register` | `tests/modules/donation/donor-auth/register.test.ts`, `tests/modules/donation/donor-auth/register-default-currency.test.ts` |
| FR-DON-004 | US-DON-001 | `POST /api/donors/register` | `tests/modules/donation/donor-auth/register.test.ts` |
| FR-DON-005 | US-DON-001 | `POST /api/donors/register` | `tests/modules/donation/donor-auth/register.test.ts`, `tests/modules/donation/donor-auth/register-default-currency.test.ts` |
| FR-DON-006 | US-DON-001 | `POST /api/donors/register` | `tests/modules/donation/donor-auth/register.test.ts`, `tests/modules/donation/donor-auth/register-duplicate-email.test.ts` |
| FR-DON-007 | US-DON-002 | `POST /api/donors/login` | `tests/modules/donation/donor-auth/login.test.ts` |
| FR-DON-008 | US-DON-002 | `POST /api/donors/login` | `tests/modules/donation/donor-auth/login.test.ts` |
| FR-DON-009 | US-DON-002 | `POST /api/donors/login` | `tests/modules/donation/donor-auth/login.test.ts`, `tests/modules/donation/donor-auth/login-failed-audit.test.ts` |
| FR-DON-010 | US-DON-003 | `POST /api/donors/refresh` | `tests/modules/donation/donor-auth/refresh.test.ts` |
| FR-DON-011 | US-DON-003 | `POST /api/donors/refresh` | `tests/modules/donation/donor-auth/refresh.test.ts`, `tests/modules/donation/donor-auth/refresh-reuse.test.ts` |
| FR-DON-012 | US-DON-004 | `POST /api/donors/logout` | `tests/modules/donation/donor-auth/logout.test.ts` |
| FR-DON-013 | US-DON-005 | `PATCH /api/donors/change-password` | `tests/modules/donation/donor-auth/change-password.test.ts` |
| FR-DON-014 | US-DON-005 | `PATCH /api/donors/change-password` | `tests/modules/donation/donor-auth/change-password.test.ts` |
| FR-DON-015 | US-DON-006 | `GET /api/donors/me` | `tests/modules/donation/donors/get-me.test.ts` |
| FR-DON-016 | US-DON-007 | `PATCH /api/donors/me` | `tests/modules/donation/donors/update-me.test.ts` |
| FR-DON-017 | US-DON-007 | `PATCH /api/donors/me` | `tests/modules/donation/donors/update-me.test.ts` |
| FR-DON-018 | US-DON-008 | `POST /api/donors` | `tests/modules/donation/donors/admin-create.test.ts` |
| FR-DON-019 | US-DON-008 | `POST /api/donors` | `tests/modules/donation/donors/admin-create.test.ts` |
| FR-DON-020 | US-DON-008 | `POST /api/donors` | `tests/modules/donation/donors/admin-create.test.ts`, `tests/modules/donation/donors/admin-create-duplicate-email.test.ts` |
| FR-DON-021 | US-DON-009 | `GET /api/donors` | `tests/modules/donation/donors/list.test.ts` |
| FR-DON-022 | US-DON-010 | `GET /api/donors/{donorId}` | `tests/modules/donation/donors/get.test.ts` |
| FR-DON-023 | US-DON-011 | `PATCH /api/donors/{donorId}` | `tests/modules/donation/donors/admin-update.test.ts` |
| FR-DON-024 | US-DON-012 | `GET /api/donors/me/accounts` | `tests/modules/donation/donor-accounts/list-my.test.ts` |
| FR-DON-025 | US-DON-013 | `GET /api/donors/me/accounts/{accountId}` | `tests/modules/donation/donor-accounts/get-my.test.ts`, `tests/modules/donation/donor-accounts/get-my-forbidden.test.ts` |
| FR-DON-026 | US-DON-014 | `POST /api/donors/me/accounts` | `tests/modules/donation/donor-accounts/create-my.test.ts` |
| FR-DON-027 | US-DON-014 | `POST /api/donors/me/accounts` | `tests/modules/donation/donor-accounts/create-my.test.ts`, `tests/modules/donation/donor-accounts/create-my-duplicate-currency.test.ts` |
| FR-DON-028 | US-DON-015 | `PATCH /api/donors/me/accounts/{accountId}` | `tests/modules/donation/donor-accounts/close-my.test.ts` |
| FR-DON-029 | US-DON-016 | `GET /api/donors/{donorId}/accounts` | `tests/modules/donation/donor-accounts/list-for-donor.test.ts` |
| FR-DON-030 | US-DON-017 | `GET /api/donors/{donorId}/accounts/{accountId}` | `tests/modules/donation/donor-accounts/get-for-donor.test.ts` |
| FR-DON-031 | US-DON-018 | `PATCH /api/donors/{donorId}/accounts/{accountId}` | `tests/modules/donation/donor-accounts/update-for-donor.test.ts`, `tests/modules/donation/donor-accounts/update-conflicting-flags.test.ts` |
| FR-DON-032 | US-DON-018 | `PATCH /api/donors/{donorId}/accounts/{accountId}` | `tests/modules/donation/donor-accounts/update-for-donor.test.ts`, `tests/modules/donation/donor-accounts/update-flag-suspend.test.ts` |
| FR-DON-033 | US-DON-018 | `PATCH /api/donors/{donorId}/accounts/{accountId}` | `tests/modules/donation/donor-accounts/update-for-donor.test.ts`, `tests/modules/donation/donor-accounts/update-unflag-active.test.ts` |
| FR-DON-034 | US-DON-019 | `POST /api/donations` | `tests/modules/donation/donations/create.test.ts` |
| FR-DON-035 | US-DON-019 | `POST /api/donations` | `tests/modules/donation/donations/create.test.ts` |
| FR-DON-036 | US-DON-019 | `POST /api/donations` | `tests/modules/donation/donations/create.test.ts`, `tests/modules/donation/donations/create-mixed-detail.test.ts` |
| FR-DON-037 | US-DON-019 | `POST /api/donations` | `tests/modules/donation/donations/create.test.ts`, `tests/modules/donation/donations/create-mixed-detail.test.ts` |
| FR-DON-038 | US-DON-019 | `POST /api/donations` | `tests/modules/donation/donations/create.test.ts`, `tests/modules/donation/donations/create-mixed-detail.test.ts` |
| FR-DON-039 | US-DON-019 | `POST /api/donations` | `tests/modules/donation/donations/create.test.ts`, `tests/modules/donation/donations/create-inactive-account.test.ts` |
| FR-DON-040 | US-DON-019 | `POST /api/donations` | `tests/modules/donation/donations/create.test.ts`, `tests/modules/donation/donations/create-foreign-account.test.ts` |
| FR-DON-041 | US-DON-020 | `GET /api/donations/my-donations` | `tests/modules/donation/donations/my-donations.test.ts` |
| FR-DON-042 | US-DON-021 | `PATCH /api/donations/{donationId}/cancel` | `tests/modules/donation/donations/cancel.test.ts`, `tests/modules/donation/donations/cancel-all-detail.test.ts` |
| FR-DON-043 | US-DON-021 | `PATCH /api/donations/{donationId}/cancel` | `tests/modules/donation/donations/cancel.test.ts`, `tests/modules/donation/donations/cancel-non-pending.test.ts` |
| FR-DON-044 | US-DON-022 | `GET /api/donations` | `tests/modules/donation/donations/list-all.test.ts` |
| FR-DON-045 | US-DON-023 | `GET /api/donations/donor/{donorId}` | `tests/modules/donation/donations/list-by-donor.test.ts` |
| FR-DON-046 | US-DON-024 | `GET /api/donations/{donationId}` | `tests/modules/donation/donations/get.test.ts` |
| FR-DON-047 | US-DON-025 | `GET /api/donations/inventory/donations` | `tests/modules/donation/donations/list-inventory.test.ts` |
| FR-DON-048 | US-DON-026 | `GET /api/donations/financial/donations` | `tests/modules/donation/donations/list-financial.test.ts` |
| FR-DON-049 | US-DON-027 | `PATCH /api/donations/{donationId}/receive/financial` | `tests/modules/donation/donations/receive-financial.test.ts`, `tests/modules/donation/donations/receive-financial-project-designated.test.ts` |
| FR-DON-050 | US-DON-027 | `PATCH /api/donations/{donationId}/receive/financial` | `tests/modules/donation/donations/receive-financial.test.ts`, `tests/modules/donation/donations/receive-financial-project-designated.test.ts` |
| FR-DON-051 | US-DON-027 | `PATCH /api/donations/{donationId}/receive/financial` | `tests/modules/donation/donations/receive-financial.test.ts`, `tests/modules/donation/donations/receive-financial-project-designated.test.ts` |
| FR-DON-052 | US-DON-027 | `PATCH /api/donations/{donationId}/receive/financial` | `tests/modules/donation/donations/receive-financial.test.ts`, `tests/modules/donation/donations/receive-financial-project-designated.test.ts` |
| FR-DON-053 | US-DON-027 | `PATCH /api/donations/{donationId}/receive/financial` | `tests/modules/donation/donations/receive-financial.test.ts`, `tests/modules/donation/donations/receive-financial-currency-mismatch.test.ts` |
| FR-DON-054 | US-DON-027 | `PATCH /api/donations/{donationId}/receive/financial` | `tests/modules/donation/donations/receive-financial.test.ts`, `tests/modules/donation/donations/receive-financial-plain.test.ts` |
| FR-DON-055 | US-DON-027 | `PATCH /api/donations/{donationId}/receive/financial` | `tests/modules/donation/donations/receive-financial.test.ts`, `tests/modules/donation/donations/receive-financial-plain.test.ts` |
| FR-DON-056 | US-DON-028 | `PATCH /api/donations/{donationId}/receive/inventory` | `tests/modules/donation/donations/receive-inventory.test.ts`, `tests/modules/donation/donations/receive-inventory-mixed.test.ts` |
| FR-DON-057 | US-DON-028 | `PATCH /api/donations/{donationId}/receive/inventory` | `tests/modules/donation/donations/receive-inventory.test.ts`, `tests/modules/donation/donations/receive-inventory-mixed.test.ts` |
| FR-DON-058 | US-DON-028 | `PATCH /api/donations/{donationId}/receive/inventory` | `tests/modules/donation/donations/receive-inventory.test.ts`, `tests/modules/donation/donations/receive-inventory-mixed.test.ts` |
| FR-DON-059 | US-DON-028 | `PATCH /api/donations/{donationId}/receive/inventory` | `tests/modules/donation/donations/receive-inventory.test.ts`, `tests/modules/donation/donations/receive-inventory-mixed.test.ts` |
| FR-DON-060 | US-DON-028 | `PATCH /api/donations/{donationId}/receive/inventory` | `tests/modules/donation/donations/receive-inventory.test.ts`, `tests/modules/donation/donations/receive-inventory-mixed.test.ts`, `tests/modules/donation/donations/receive-inventory-non-pending.test.ts` |
| FR-DON-061 | US-DON-028 | `PATCH /api/donations/{donationId}/receive/inventory` | `tests/modules/donation/donations/receive-inventory.test.ts`, `tests/modules/donation/donations/receive-inventory-project.test.ts` |
| FR-DON-062 | US-DON-028 | `PATCH /api/donations/{donationId}/receive/inventory` | `tests/modules/donation/donations/receive-inventory.test.ts`, `tests/modules/donation/donations/receive-inventory-project.test.ts`, `tests/modules/donation/donations/receive-inventory-project-mismatch.test.ts` |
| FR-DON-063 | US-DON-028 | `PATCH /api/donations/{donationId}/receive/inventory` | `tests/modules/donation/donations/receive-inventory.test.ts`, `tests/modules/donation/donations/receive-inventory-project.test.ts` |
| FR-DON-064 | US-DON-028 | `PATCH /api/donations/{donationId}/receive/inventory` | `tests/modules/donation/donations/receive-inventory.test.ts`, `tests/modules/donation/donations/receive-inventory-unconfigured-parcel.test.ts` |
| FR-DON-065 | US-DON-028 | `PATCH /api/donations/{donationId}/receive/inventory` | `tests/modules/donation/donations/receive-inventory.test.ts`, `tests/modules/donation/donations/receive-inventory-unconfigured-parcel.test.ts` |
| FR-DON-066 | US-DON-019 | `POST /api/donations` | `tests/modules/donation/donations/create.test.ts` |
| FR-DON-067 | US-DON-020 | `GET /api/donations/my-donations` | `tests/modules/donation/donations/my-donations.test.ts` |
| FR-DON-068 | US-DON-022 | `GET /api/donations` | `tests/modules/donation/donations/list-all.test.ts` |
| FR-DON-069 | US-DON-023 | `GET /api/donations/donor/{donorId}` | `tests/modules/donation/donations/list-by-donor.test.ts` |
| FR-DON-070 | US-DON-025 | `GET /api/donations/inventory/donations` | `tests/modules/donation/donations/list-inventory.test.ts` |
| FR-DON-071 | US-DON-026 | `GET /api/donations/financial/donations` | `tests/modules/donation/donations/list-financial.test.ts` |
| FR-DON-072 | US-DON-027 | `PATCH /api/donations/{donationId}/receive/financial` | `tests/modules/donation/donations/receive-financial.test.ts` |
| FR-DON-073 | US-DON-028 | `PATCH /api/donations/{donationId}/receive/inventory` | `tests/modules/donation/donations/receive-inventory.test.ts` |
| FR-DON-074 | US-DON-012 | `GET /api/donors/me/accounts` | `tests/modules/donation/donor-accounts/list-my.test.ts` |
| FR-DON-075 | US-DON-016 | `GET /api/donors/{donorId}/accounts` | `tests/modules/donation/donor-accounts/list-for-donor.test.ts` |
| FR-DON-076 | US-DON-009 | `GET /api/donors` | `tests/modules/donation/donors/list.test.ts` |
| FR-DON-077 | US-DON-001 | `POST /api/donors/register` | `tests/modules/donation/donor-auth/register.test.ts` |
| FR-DON-078 | US-DON-019 | `POST /api/donations` | `tests/modules/donation/donations/create.test.ts` |

---

## 3.9.4 Functional Requirements (reference list)

| FR-ID | Requirement |
|---|---|
| FR-DON-001 | The system shall allow a public user to register as a donor via `POST /api/donors/register` and shall return an access token and a refresh token on success. |
| FR-DON-002 | The system shall hash the donor's password with bcrypt and store the hash in `donors.password_hash`. |
| FR-DON-003 | The system shall create a `donor_accounts` row for the new donor with the supplied `currency` (defaulting to `"USD"` when omitted) and `status = ACTIVE`. |
| FR-DON-004 | The system shall write an audit row with `action = CREATE` and `entityType = DONOR` for the registration, in the same transaction as the donor creation. |
| FR-DON-005 | The system shall write an audit row with `action = CREATE` and `entityType = DONOR_ACCOUNT` for the created donor account, in the same transaction as the donor creation. |
| FR-DON-006 | The system shall reject donor registration when the email already belongs to another donor, returning `409` with the message `Email already registered`. |
| FR-DON-007 | The system shall authenticate a donor with a valid email and password and return an access token and a refresh token. |
| FR-DON-008 | The system shall store the donor's refresh token as a hash in `donors.refresh_token` on successful login and write an audit row with `action = LOGIN` and `entityType = DONOR`. |
| FR-DON-009 | The system shall write an audit row with `action = LOGIN_FAILED` and `entityType = DONOR` for a failed donor login attempt. |
| FR-DON-010 | The system shall issue a new access token and rotate the donor's refresh token when a valid refresh token is presented. |
| FR-DON-011 | The system shall reject a donor refresh token that does not match the stored hash, is expired, is malformed, belongs to a non-donor principal, or has a mismatched subject, returning `401` with the message `Invalid refresh token`. |
| FR-DON-012 | The system shall invalidate the stored donor refresh token on logout and write an audit row with `action = LOGOUT` and `entityType = DONOR`. |
| FR-DON-013 | The system shall allow a donor to change their password when the current password matches, and shall write an audit row with `action = CHANGE_PASSWORD` and `entityType = DONOR`. |
| FR-DON-014 | The system shall enforce the password policy on the new password for donor password changes. |
| FR-DON-015 | The system shall return the authenticated donor's own profile without password or refresh-token fields. |
| FR-DON-016 | The system shall allow a donor to update their own `name`, `contactPerson`, and `phone` and shall write an audit row with `action = UPDATE` and `entityType = DONOR`. |
| FR-DON-017 | The system shall allow a donor's self-update to include any subset of `name`, `contactPerson`, and `phone` and shall reject empty payloads with a validation error. |
| FR-DON-018 | The system shall allow `ADMIN` and `FINANCE_MANAGER` to create a donor via `POST /api/donors` and shall write an audit row with `action = CREATE` and `entityType = DONOR`. |
| FR-DON-019 | The system shall create a `donor_accounts` row for an admin-created donor with the supplied `currency` (defaulting to `"USD"` when omitted) and shall write an audit row with `action = CREATE` and `entityType = DONOR_ACCOUNT`. |
| FR-DON-020 | The system shall reject admin donor creation when the email already belongs to another donor, returning `409` with the message `Email already registered`. |
| FR-DON-021 | The system shall list donors to `ADMIN` and `FINANCE_MANAGER` with pagination (`page` default 1, `limit` default 20, maximum 100) and a `search` filter (1–255 characters). |
| FR-DON-022 | The system shall return a single donor to `ADMIN` and `FINANCE_MANAGER`, or `404` with the message `Donor not found` when no such donor exists. |
| FR-DON-023 | The system shall allow `ADMIN` and `FINANCE_MANAGER` to update a donor's `name`, `contactPerson`, `phone`, `donorType`, and `notes` and shall write an audit row with `action = UPDATE` and `entityType = DONOR`. |
| FR-DON-024 | The system shall list a donor's own accounts to the authenticated donor with pagination and a `status` filter. |
| FR-DON-025 | The system shall return a single donor account to the authenticated donor when the account belongs to the caller, returning `403` with the message `Forbidden` when it belongs to another donor, and `404` with the message `Donor account not found` when no such account exists. |
| FR-DON-026 | The system shall allow a donor to create an account in a currency and shall write an audit row with `action = CREATE` and `entityType = DONOR_ACCOUNT`. |
| FR-DON-027 | The system shall reject donor account creation when the donor already has an account in the same currency, returning `409` with the message `An account for <currency> already exists`. |
| FR-DON-028 | The system shall allow a donor to close one of their own accounts by passing `status = CLOSED`, setting the account's `status` to `CLOSED` and writing an audit row with `action = UPDATE` and `entityType = DONOR_ACCOUNT`. |
| FR-DON-029 | The system shall list a donor's accounts to `ADMIN` and `FINANCE_MANAGER` with pagination and a `status` filter, or `404` with the message `Donor not found` when the donor does not exist. |
| FR-DON-030 | The system shall return a single donor account to `ADMIN` and `FINANCE_MANAGER` when the account belongs to the donor in the path, or `404` with the message `Donor account not found` otherwise. |
| FR-DON-031 | The system shall allow `ADMIN` and `FINANCE_MANAGER` to update a donor account's `status`, `flagged`, and `flaggedReason`, and shall reject a conflicting `status` and `flagged` combination with `400` and the message `Account status conflicts with the flagged value`. |
| FR-DON-032 | The system shall set a donor account's `status` to `SUSPENDED` and write an audit row with `action = SUSPEND` when an update sets `flagged = true` and does not supply a `status`. |
| FR-DON-033 | The system shall set a donor account's `status` to `ACTIVE` and clear `suspendedReason` to `null` when an update sets `flagged = false` without `flaggedReason`, and shall write an audit row with `action = UPDATE`. |
| FR-DON-034 | The system shall allow a donor to create a donation via `POST /api/donations` and shall write an audit row with `action = CREATE` and `entityType = DONATION` in the same transaction, with `projectId` set to the donation's `projectId` when non-null. |
| FR-DON-035 | The system shall set the created donation's `status` to `PENDING`. |
| FR-DON-036 | The system shall create a `donation_monetaries` row with `status = PENDING` when the payload includes a `monetary` object. |
| FR-DON-037 | The system shall create one `donation_items` row per `items` entry with `status = PENDING`. |
| FR-DON-038 | The system shall create one `donation_parcels` row per `parcels` entry with `status = PENDING`. |
| FR-DON-039 | The system shall reject a donation whose `monetary.donorAccountId` refers to a donor account whose `status != ACTIVE`, returning `400` with the message `Only active donor accounts can be used for monetary donations`. |
| FR-DON-040 | The system shall reject a donation whose `monetary.donorAccountId` belongs to a different donor, returning `403` with the message `Forbidden`. |
| FR-DON-041 | The system shall list a donor's own donations to the authenticated donor with pagination (`page` default 1, `limit` default 20, maximum 100), a `status` filter, and a `search` filter (1–5000 characters). |
| FR-DON-042 | The system shall allow a donor to cancel their own pending donation via `PATCH /api/donations/{donationId}/cancel`, setting all pending detail rows to `status = CANCELLED`, recalculating the donation's `status` to `CANCELLED`, and writing an audit row with `action = CANCEL` and `entityType = DONATION`. |
| FR-DON-043 | The system shall reject a donation cancellation when the donation's `status != PENDING`, returning `400` with the message `Only pending donations can be cancelled`, and when the donation belongs to another donor, returning `403` with the message `Forbidden`. |
| FR-DON-044 | The system shall list all donations to `ADMIN` only, with pagination and `status` and `search` filters. |
| FR-DON-045 | The system shall list a specific donor's donations to `ADMIN` only, with pagination and `status` and `search` filters, or `404` with the message `Donor not found` when the donor does not exist. |
| FR-DON-046 | The system shall return a single donation to `ADMIN` or to the donating donor, returning `403` with the message `Forbidden` when a donor requests a donation that belongs to another donor, and `404` with the message `Donation not found` when no such donation exists. |
| FR-DON-047 | The system shall list inventory donations to `ADMIN` and `INVENTORY_MANAGER` with pagination and `status` and `search` filters. |
| FR-DON-048 | The system shall list financial donations to `ADMIN` and `FINANCE_MANAGER` with pagination and `status` and `search` filters. |
| FR-DON-049 | The system shall allow `ADMIN` and `FINANCE_MANAGER` to receive a financial donation via `PATCH /api/donations/{donationId}/receive/financial`, locking the destination account, validating its currency and active status, marking the donation's monetary pledge as `RECEIVED`, upserting a `project_funds` row when the donation has a `projectId`, creating a `financial_transactions` row, updating the donor account's totals, recalculating the donation's status, and writing an audit row with `action = RECEIVE` and `entityType = MONETARY_DONATION`. |
| FR-DON-050 | The system shall create a `financial_transactions` row with `transactionType = PROJECT_DESIGNATED_DONATION` and a `projectFundId` when the donation has a `projectId`, and with `transactionType = DONATION` and no `projectFundId` when the donation has no `projectId`. |
| FR-DON-051 | The system shall set the financial transaction's `sourceAccountId` to `null` and `destinationAccountId` to the destination account, and shall record `amount = donation.monetary.amount`, `currency = donation.monetary.donorAccount.currency`, `donationId = <donation>`, and `createdById = acting user`. |
| FR-DON-052 | The system shall write the monetary receipt audit row with `oldValues` and `newValues` capturing the donation, donor account, destination account, project fund, and financial transaction before and after the posting. |
| FR-DON-053 | The system shall reject a financial donation receipt when the destination account's `currency` does not match the donor account's `currency`, returning `400` with the message `The destination account currency must match the donor account currency`. |
| FR-DON-054 | The system shall reject a financial donation receipt when the donation has no monetary pledge (`400`, `This donation has no monetary pledge`), when the donation's `status = CANCELLED` (`400`, `The donation has been cancelled`), when the monetary pledge's `status = CANCELLED` (`400`, `The donation has been cancelled`), when the monetary pledge's `status != PENDING` (`400`, `The monetary pledge has already been processed`), or when the donor account's `status != ACTIVE` (`400`, `The donor account is not active`). |
| FR-DON-055 | The system shall reject a financial donation receipt when the destination account is missing (`404`, `Financial account not found`) or inactive (`400`, `Destination financial account is inactive`). |
| FR-DON-056 | The system shall allow `ADMIN` and `INVENTORY_MANAGER` to receive an inventory donation via `PATCH /api/donations/{donationId}/receive/inventory`, validating the destination inventory, marking the donation's pending inventory pledges as `RECEIVED`, creating an `inventory_transactions` row of type `DONATION`, upserting the inventory's item and parcel stock rows and incrementing the quantities, updating the project parcel allocations and the project's status when a project is selected, recalculating the donation's status, and writing an audit row per inventory donation detail kind (`ITEM_DONATION` and/or `PARCEL_DONATION`) with `action = RECEIVE`. |
| FR-DON-057 | The system shall create one `inventory_transactions` row of type `DONATION` with `donationId`, `destinationInventoryId`, optional `projectId`, `createdById`, and the item and parcel lines from the donation's pledges. |
| FR-DON-058 | The system shall increment the destination inventory's item stock for each pledged item and the destination inventory's parcel stock for each pledged parcel, using upserts when the stock rows do not yet exist. |
| FR-DON-059 | The system shall update the destination inventory's parcel stock row using `SELECT … FOR UPDATE` on the `inventory_parcels` row for each pledged parcel before incrementing it. |
| FR-DON-060 | The system shall reject an inventory donation receipt when the donation's inventory pledges are not all `PENDING`, returning `400` with the message `All inventory pledges must be pending before they can be received`. |
| FR-DON-061 | The system shall reject an inventory donation receipt when the donation has no inventory pledges (`400`, `This donation has no inventory pledges`) or when the donation's `status = CANCELLED` (`400`, `The donation has been cancelled`). |
| FR-DON-062 | The system shall reject an inventory donation receipt when `data.projectId` is provided and differs from `donation.projectId`, returning `400` with the message `The selected project does not match the donation project`. |
| FR-DON-063 | The system shall reject an inventory donation receipt when the destination inventory is missing (`404`, `Destination inventory not found`) or inactive (`400`, `Destination inventory is inactive`). |
| FR-DON-064 | The system shall reject an inventory donation receipt when a pledged parcel is not configured for the selected project (`400`, `A pledged parcel is not configured for the selected project`) or when the project's parcel aid for that parcel is `CANCELLED` or `COMPLETED` (`400`, `A pledged parcel cannot receive inventory for the selected project`). |
| FR-DON-065 | The system shall reject an inventory donation receipt when the selected project's `status` is `CANCELLED` or `COMPLETED` (`400`, `Inventory cannot be allocated to a completed or cancelled project`). |
| FR-DON-066 | The system shall reject a donation creation payload that includes no `monetary`, no `items`, and no `parcels`, returning `400` with a validation error and the message `A donation must include money, items, or parcels`. |
| FR-DON-067 | The system shall validate the `status` filter on `GET /api/donations/my-donations` as a `DonationStatus` enum value and the `search` filter as 1–5000 characters. |
| FR-DON-068 | The system shall validate the `limit` filter on `GET /api/donations` and `GET /api/donations/my-donations` as not exceeding 100. |
| FR-DON-069 | The system shall validate the `{donorId}` path parameter on `GET /api/donations/donor/{donorId}` as a positive integer string. |
| FR-DON-070 | The system shall reject `GET /api/donations/inventory/donations` when the caller is not `ADMIN` or `INVENTORY_MANAGER`, returning `403`. |
| FR-DON-071 | The system shall reject `GET /api/donations/financial/donations` when the caller is not `ADMIN` or `FINANCE_MANAGER`, returning `403`. |
| FR-DON-072 | The system shall reject `PATCH /api/donations/{donationId}/receive/financial` when the caller is not `ADMIN` or `FINANCE_MANAGER`, returning `403`. |
| FR-DON-073 | The system shall reject `PATCH /api/donations/{donationId}/receive/inventory` when the caller is not `ADMIN` or `INVENTORY_MANAGER`, returning `403`. |
| FR-DON-074 | The system shall validate the `status` filter on `GET /api/donors/me/accounts` as a `DonorAccountStatus` enum value. |
| FR-DON-075 | The system shall validate the `status` filter on `GET /api/donors/{donorId}/accounts` as a `DonorAccountStatus` enum value and the `limit` as not exceeding 100. |
| FR-DON-076 | The system shall validate the `search` filter on `GET /api/donors` as 1–255 characters and the `limit` as not exceeding 100. |
| FR-DON-077 | The system shall validate the donor registration payload (`name` 1–255 characters, `contactPerson` 1–255 characters, `phone` 5–30 characters, valid `email` up to 255 characters, `password` matching the password policy, `donorType` in the `DonorType` enum, `currency` in `{"ILS", "USD", "JOD"}` with default `"USD"`). |
| FR-DON-078 | The system shall validate the donation creation payload (`projectId` optional positive integer string, `note` up to 5000 characters, `monetary.amount` positive, `items[].quantity` positive, `parcels[].quantity` positive integer) and reject any invalid field. |

---

## 3.9.5 Donor password recovery and email verification

- `POST /api/donors/forgot-password` is public and returns the same generic success response for existing and nonexistent emails.
- `POST /api/donors/reset-password` accepts a 64-character token and password-policy-compliant password. Reset links expire after 15 minutes and are single-use.
- `POST /api/donors/verify-email` consumes an email-verification token and verifies the exact registered donor email.
- `POST /api/donors/resend-verification` is public and generic, with IP/email rate limiting and token rotation.
- Password reset and password change clear `donors.refresh_token` and increment `donors.session_version` atomically, invalidating previously issued DONOR access and refresh tokens.
- Invalid, expired, reused, cross-purpose, and cross-principal tokens return `400`.
- Raw tokens and token hashes are never included in API responses or audit records.

## 3.9.6 Known gaps and notes

- **Donor registration does not set `must_change_password`:** the `donors` table has no `must_change_password` column. The donor registration flow does not force a password change on first login. This is consistent with the donor not being created by an admin in the registration path. If the admin-create donor path is treated as an initial password flow, a `must_change_password` column should be added; see `docs/authorization.md` gap G-06.
- **`donors.refresh_token` stored as hash:** the service hashes the refresh token before storing it in `donors.refresh_token`. This is consistent with the `users` and `families` modules. FR-DON-008 captures this.
- **`currency` default on registration:** the `donorRegisterSchema` uses `.default("USD")` for `currency`. When a client omits `currency`, the schema supplies `"USD"` and the service creates a `USD` donor account. US-DON-001 AC13 and FR-DON-003 capture this. The admin-create path reuses the same schema (via `donorRegisterSchema` import in `donor.schema.ts`), so the same default applies to admin-created donors; FR-DON-019 captures this.
- **Donor self-update cannot change email or donorType:** the `updateDonorProfileSchema` used by `PATCH /api/donors/me` accepts only `name`, `contactPerson`, and `phone`. The `donorType` and `notes` fields are admin-only via `adminUpdateDonorSchema`. US-DON-007 captures this; FR-DON-016 and FR-DON-023 record the split.
- **`PATCH /api/donors/{donorId}/accounts/{accountId}` cannot be used to close via `status = CLOSED` on the donor's own account:** the donor's own close path is `PATCH /api/donors/me/accounts/{accountId}` with `status = CLOSED`, while the admin path is `PATCH /api/donors/{donorId}/accounts/{accountId}` with `status`, `flagged`, and `flaggedReason`. US-DON-015 and US-DON-018 capture the two paths separately. The admin path's `status` accepts `ACTIVE`, `SUSPENDED`, and `CLOSED` (via the `DonorAccountStatus` enum) and writes `action = SUSPEND` only when the final `status` is `SUSPENDED` (via the `flagged = true` path or the `status = SUSPENDED` path). FR-DON-032 and FR-DON-033 capture the audit action distinction.
- **Admin update audit action depends on final status:** the `updateDonorAccount` service sets the audit action to `SUSPEND` when the final `status === SUSPENDED` and `UPDATE` otherwise. The `suspendAccount` helper (not exposed through an HTTP endpoint) always sets `SUSPEND` and does not appear in the API specification's route list; it is included here only because the audit action mapping is shared. The story US-DON-018 does not test the `suspendAccount` helper directly.
- **`PATCH /api/donors/{donorId}/accounts/{accountId}` requires at least one field:** the `updateDonorAccountSchema` `.refine((data) => Object.keys(data).length > 0, ...)` check rejects an empty payload with `400` and the message `At least one account field must be provided`. US-DON-018 AC6 captures this.
- **`updateDonorAccountSchema` conflict check:** the schema `.refine` checks that when both `status` and `flagged` are supplied, they are consistent (`flagged = true` implies `status = SUSPENDED`, `flagged = false` implies `status = ACTIVE`). When only one is supplied, the schema passes and the service computes the other. US-DON-018 AC5 captures the conflict case.
- **Donation status recalculation:** the `recalculateDonationStatus` helper sets the donation's status based on the detail row statuses: `CANCELLED` when all detail rows are cancelled; `PENDING` when all detail rows are pending or when there are no detail rows; `PARTIAL` when at least one detail row is pending and at least one is not; `COMPLETED` otherwise. It also sets `receivedAt` to the current timestamp when the first detail row is received and `null` otherwise. US-DON-021 and US-DON-027 capture the recalculation indirectly through the status change. The helper is exported and reused by the inventory receipt flow. No story asserts the exact status recalculation table directly; tests should verify the resulting donation `status` after each receipt.
- **`donation_monetaries` and `donation_items` and `donation_parcels` status changes are guarded by `count` checks:** the receive-financial flow sets the `donation_monetaries` row to `RECEIVED` with a `where: { status: PENDING }` and checks `count === 1`. The receive-inventory flow sets the `donation_items` and `donation_parcels` rows with `where: { status: PENDING }` and checks `count === pledgedItems.length` and `count === pledgedParcels.length`. This ensures concurrent receipts are rejected with `400` (`The monetary pledge has already been processed` for financial, `Inventory pledges have already been processed` for inventory). FR-DON-053 and FR-DON-060 capture the resulting rejections.
- **`receiveInventory` accepts an optional `projectId` that overrides the donation's `projectId` when the donation has none:** the service computes `projectId = data.projectId ? parseId(data.projectId) : donation.projectId ?? undefined`. If the donation has no `projectId` and the receipt supplies one, the inventory is allocated to that project (and the project's parcel aids are validated and updated). If the donation has a `projectId` and the receipt supplies a different one, the request is rejected with `The selected project does not match the donation project`. US-DON-028 AC9 and S-DON-021 capture this. FR-DON-062 captures the mismatch rejection.
- **`receiveInventory` sets the project's `status` to `ACTIVE`:** when a project is selected, the service sets `project.status = ACTIVE`. This means receiving an inventory donation for a project can move it out of `DRAFT` (or leave it `ACTIVE` if it already is). The service does not validate that the project's current status is one that allows the transition; it only checks that it is not `CANCELLED` or `COMPLETED`. US-DON-028 AC2 and S-DON-020 capture this. FR-DON-056 records the `ACTIVE` transition.
- **`receiveInventory` does not increment inventory items if the donation has no item pledges:** the item loop runs only over `donation.pledgedItems`. The parcel loop runs only over `donation.pledgedParcels`. A donation with only parcels will not touch `inventory_items`; a donation with only items will not touch `inventory_parcels`. US-DON-028 AC2 captures the loop semantics.
- **`inventory_transaction_parcels` and `inventory_transaction_items` are created inline on the inventory transaction:** the service creates the `inventory_transactions` row with nested `items` and `parcels` create blocks, so the detail lines are created in the same write. US-DON-028 AC2 captures this.
- **`project_parcels` allocation update on inventory receipt with a project:** the service calls `parcelAidRepository.receiveDonationAllocation(projectParcel.id, destinationInventoryId, parcel.quantity, tx)` for each pledged parcel when a project is selected. The exact update to the allocation row (available quantity, beneficiaries count) is in the repository; US-DON-028 AC2 and S-DON-020 capture the observable effect (the allocation's available quantity increases by the received quantity). Tests should assert the allocation's `availableQuantity` change.
- **`receiveInventory` audit rows per detail kind:** the service writes one audit row per `AuditEntityType` present in the donation's pledge list: `ITEM_DONATION` when the donation has item pledges, `PARCEL_DONATION` when it has parcel pledges. A donation with both pledge kinds writes two audit rows. US-DON-028 AC2 and S-DON-019 capture this. FR-DON-056 records the per-kind audit rows.
- **`receiveFinancial` audit row `entityId` uses the donation id:** the `receiveFinancial` audit row is written with `entityType = MONETARY_DONATION` and `entityId = id` (the donation id, not the `donation_monetaries` row's primary key, which is also the donation id per the schema). This is consistent with the `donation_monetaries.donation_id` primary key. The audit row's `entity_id` therefore equals the donation id. Tests should assert `entity_id === donationId`.
- **`receiveFinancial` audit row `oldValues.donation` vs `oldDonation`:** the service fetches `oldDonation = donationRepository.findById(id, tx)` before the `tx.donation.findUnique` call. Both are read inside the transaction, so `oldDonation` is the state before the receipt and the later `updatedDonation` is the state after. The audit row's `oldValues.donation` is `oldDonation` and `newValues.donation` is `updatedDonation`. US-DON-027 AC2 captures this.
- **`receiveFinancial` creates a `project_funds` row when the donation has a `projectId` and the destination account does not yet have one:** the service calls `projectFundRepository.upsertForDonation(donation.projectId, destinationAccountId, tx)` when `donation.projectId !== null`. If the `project_funds` row exists, it is used; if not, it is created. The service captures the pre-receipt `oldProjectFund` (null when the row did not exist) and the post-receipt `updatedProjectFund` for the audit row. US-DON-027 AC2 and S-DON-016 capture this.
- **`donor_accounts` totals update:** the service calls `donorAccountRepository.recordDonation(donorAccountId, amount, now, isFirstDonation, tx)`. The `isFirstDonation` flag is `donation.monetary.donorAccount.firstDonationAt === null`. The repository is expected to increment `totalDonated` and `donationCount`, set `lastDonationAt` to `now`, and set `firstDonationAt` to `now` when `isFirstDonation` is true. US-DON-027 AC2 captures the donor account update. Tests should assert `totalDonated`, `donationCount`, `lastDonationAt`, and `firstDonationAt` (set on first donation and preserved on subsequent ones).
- **`donationRepository.findManyForInventory` vs `findManyForFinancial`:** the `listInventoryDonations` and `listFinancialDonations` handlers delegate to `donationRepository.findManyForInventory` and `donationRepository.findManyForFinancial` respectively, with `inventoryOnly: true` and `financialOnly: true` flags in the filters. The repository is expected to filter to donations that have at least one `donation_items` or `donation_parcels` row for the inventory view and at least one `donation_monetaries` row for the financial view. US-DON-025 and US-DON-026 capture this. Tests should assert that a donation with only a monetary pledge does not appear in the inventory list and a donation with only item pledges does not appear in the financial list.
- **`GET /api/donations/{donationId}` access for `ADMIN`:** the route is `Donor principal or ADMIN`, and the service checks `requestUser.principalType === PrincipalType.DONOR` and then compares `donation.donorId` against `requestUser.sub`. For `ADMIN` (a staff user with `principalType = USER`), the check is skipped and any donation is returned. US-DON-024 AC1 and AC2 capture this.
- **`PATCH /api/donations/{donationId}/cancel` access for `ADMIN`:** the route is `Donor principal` only, and the controller's handler requires the caller to be the donor. The service also checks `donation.donorId !== donorId` and throws `403`. US-DON-021 AC4 and AC6 capture this. An `ADMIN` cannot cancel a donor's donation through this endpoint.
- **`GET /api/donations` and `GET /api/donations/donor/{donorId}` are `ADMIN`-only:** the API specification lists only `ADMIN` for these routes. `FINANCE_MANAGER` cannot list all donations or a specific donor's donations; they must use `GET /api/donations/financial/donations` for financial donations. US-DON-022 AC6 and US-DON-023 AC6 capture this.
- **`donation_items` and `donation_parcels` status on receipt of inventory donation with mixed detail:** the receive-inventory handler checks `donation.pledgedItems.some(item => item.status !== PENDING) || donation.pledgedParcels.some(parcel => parcel.status !== PENDING)` and rejects with `All inventory pledges must be pending before they can be received`. This means a donation whose monetary pledge has been received (`RECEIVED`) but whose inventory pledges are still `PENDING` can still have its inventory pledges received. US-DON-028 AC6 captures the per-kind check. FR-DON-060 records the per-kind check.

---

## Change log

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-14 | — | Initial donation module functional requirements. Twenty-eight stories, twenty-three scenarios, seventy-eight FRs covering donor authentication, donor profile, donor accounts, donation creation, listing, cancellation, and the financial and inventory receipt flows with their locking, status recalculation, and audit rules. |