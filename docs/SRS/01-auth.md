# Auth - Functional Requirements

**Module:** `src/modules/auth/`  
**Submodules:** `user-auth`, `users`  
**Endpoints covered:** 12 (see [docs/API-specification.md](../API-specification.md))  
**Authorization reference:** [docs/users-and-roles.md](../user-&-roles-specification.md) §4.1  
**Stories:** 11 · **Scenarios:** 6 · **FRs:** 26

---

## 3.1.1 User Stories (with acceptance criteria)

### User authentication (`/api/auth`)

#### US-AUTH-001: Staff user logs in with email and password

**As a** staff user
**I want** to authenticate with my email and password
**So that** I can access the modules my role permits

**Acceptance criteria**

- AC1: Given a registered active user and a correct password, when the user submits `POST /api/users/login` with a valid email and password, then the response is `200` with `accessToken`, `refreshToken`, and `mustChangePassword` in the body.
- AC2: Given a correct login, when the response is returned, then `users.last_login_at` is updated to the current timestamp and an audit row with `action = LOGIN` and `entityType = USER` is written for the authenticated user.
- AC3: Given an unknown email or an incorrect password, when the user submits `POST /api/users/login`, then the response is `401` with the message `Invalid email or password`, and an audit row with `action = LOGIN_FAILED` and `entityType = USER` is written.
- AC4: Given a user with `is_active = false`, when the user submits valid credentials, then the response is `401` with the message `Invalid email or password` and no tokens are issued.
- AC5: Given a successful login, when the response is returned, then the returned `refreshToken` is stored in `users.refresh_token` as a hash (not the raw token).
- AC6: Given a login request, when the email is present, then the email is normalized (trimmed and lowercased) before lookup.
- AC7: Given a login request with a password longer than 100 characters, when the request is validated, then the response is `400` with a validation error on the `password` field.
- AC8: Given a successful login for a user with `must_change_password = true`, when the response is returned, then `mustChangePassword` is `true` in the response body.

**Traceability:** FR-AUTH-001, FR-AUTH-002, FR-AUTH-003, FR-AUTH-004, FR-AUTH-005  
**Endpoints:** `POST /api/users/login`
**Tests:** `tests/modules/auth/user-auth/login.test.ts`

##### Scenario S-AUTH-001: Failed login writes an audit row without a user context

**Given** no user exists with email `ghost@example.com`  
**When** the client submits `POST /api/auth/login` with that email and any password  
**Then** the response is `401` with the message `Invalid email or password`  
**And** an audit row is written with `user_id = NULL`, `action = LOGIN_FAILED`, `entity_type = USER`, `entity_id = 0`, and `new_values` containing the attempted email and timestamp

**Traceability:** FR-AUTH-003
**Tests:** `tests/modules/auth/user-auth/login-failed-audit.test.ts` (TODO)

##### Scenario S-AUTH-002: Failed login for an inactive account still writes an audit row with the branch

**Given** an existing user with email `inactive@example.com` and `is_active = false`  
**And** the user belongs to branch `111`  
**When** the client submits `POST /api/users/login` with that email and the correct password  
**Then** the response is `401` with the message `Invalid email or password`  
**And** an audit row is written with `action = LOGIN_FAILED`, `entity_type = USER`, `branch_id = 111`, and the attempted email in `new_values`

**Traceability:** FR-AUTH-003  
**Tests:** `tests/modules/auth/user-auth/login-inactive-audit.test.ts` (TODO)

---

#### US-AUTH-002: Staff user refreshes an expired access token

**As a** staff user
**I want** to exchange a valid refresh token for a new access token
**So that** I can keep working without logging in again

**Acceptance criteria**

- AC1: Given a valid, unexpired refresh token that matches the stored hash for an active user, when the client submits `POST /api/users/refresh`, then the response is `200` with a new `accessToken`, a new `refreshToken`, and `mustChangePassword` in the body.
- AC2: Given a successful refresh, when the response is returned, then `users.refresh_token` is replaced with the hash of the new refresh token and the old hash is no longer accepted.
- AC3: Given an invalid, malformed, or expired refresh token, when the client submits `POST /api/users/refresh`, then the response is `401` with the message `Invalid refresh token`.
- AC4: Given a refresh token whose subject does not match the user stored against the token hash, when the client submits `POST /api/users/refresh`, then the response is `401` with the message `Invalid refresh token`.
- AC5: Given a refresh token belonging to a principal whose `principalType` is not `USER`, when the client submits `POST /api/auth/refresh`, then the response is `401` with the message `Invalid refresh token`.
- AC6: Given a refresh token belonging to a user with `is_active = false`, when the client submits `POST /api/auth/refresh`, then the response is `401` with the message `Invalid refresh token`.
- AC7: Given a successful refresh, when the response is returned, then no audit row is written (token refreshes are intentionally not audited).

**Traceability:** FR-AUTH-006, FR-AUTH-007, FR-AUTH-008  
**Endpoints:** `POST /api/auth/refresh`  
**Tests:** `tests/modules/auth/user-auth/refresh.test.ts` (TODO)  

##### Scenario S-AUTH-003: Reuse of a rotated refresh token is rejected

**Given** a user holds refresh token `R1`  
**And** `R1` has already been used once and rotated to `R2`, so `users.refresh_token` holds `hash(R2)`  
**When** the client submits `POST /api/auth/refresh` with `R1`  
**Then** the response is `401` with the message `Invalid refresh token`  
**And** `users.refresh_token` remains `hash(R2)` (the stored value is not modified by the failed attempt)  
**And** no audit row is written

**Traceability:** FR-AUTH-007
**Tests:** `tests/modules/auth/user-auth/refresh-reuse.test.ts` (TODO)

---

#### US-AUTH-003: Staff user logs out

**As a** staff user
**I want** to end my session
**So that** my refresh token can no longer be used

**Acceptance criteria**

- AC1: Given an authenticated staff user with a stored refresh token, when the user submits `POST /api/users/logout`, then the response is `200` with `{ message: "Logged out successfully" }`.
- AC2: Given a successful logout, when the response is returned, then `users.refresh_token` is set to `NULL` for that user and any subsequent `POST /api/auth/refresh` with the previously issued token returns `401`.
- AC2a: Given a successful logout, when the response is returned, then `users.session_version` is incremented so all previously issued USER access tokens are rejected.
- AC3: Given a successful logout, when the response is returned, then an audit row with `action = LOGOUT` and `entityType = USER` is written, with `oldValues` containing `{ sessionActive: true }` and `newValues` containing `{ sessionActive: false }`.
- AC4: Given a request to `POST /api/auth/logout` without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-AUTH-009
**Endpoints:** `POST /api/users/logout`
**Tests:** `tests/modules/auth/user-auth/logout.test.ts`

---

#### US-AUTH-004: Staff user retrieves their own profile

**As a** staff user
**I want** to read my own account details
**So that** I can confirm my role and branch before using the system

**Acceptance criteria**

- AC1: Given an authenticated staff user, when the user submits `GET /api/users/me`, then the response is `200` with the user's profile (id, fullName, email, role, branchId, phone, avatarUrl, isActive, mustChangePassword, lastLoginAt, createdAt, updatedAt).
- AC2: Given the response for `GET /api/users/me`, when the body is inspected, then it does not include `passwordHash` or `refreshToken`.
- AC3: Given a request to `GET /api/users/me` without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-AUTH-010
**Endpoints:** `GET /api/users/me`
**Tests:** `tests/modules/auth/user-auth/me.test.ts`

---

#### US-AUTH-005 - Staff user changes their own password

**As a** staff user
**I want** to change my password
**So that** I can keep my account secure and clear any `mustChangePassword` flag

**Acceptance criteria**

- AC1: Given an authenticated staff user and a correct current password, when the user submits `PATCH /api/users/change-password` with a new password that satisfies the password policy, then the response is `200` with `{ message: "Password changed successfully" }`.
- AC2: Given a correct current password, when the change succeeds, then `users.password_hash` is replaced with the hash of the new password and `users.must_change_password` is set to `false`.
- AC3: Given an incorrect current password, when the user submits `PATCH /api/users/change-password`, then the response is `400` with the message `Current password is incorrect` and no change is persisted.
- AC4: Given a new password that fails the password policy (fewer than 8 characters, missing an uppercase letter, missing a lowercase letter, missing a digit, or missing a special character from `@$!%*?&_#.-`), when the request is validated, then the response is `400` with a validation error on the `newPassword` field.
- AC5: Given a new password longer than 100 characters, when the request is validated, then the response is `400` with a validation error on the `newPassword` field.
- AC6: Given a successful password change, when the response is returned, then an audit row with `action = CHANGE_PASSWORD` and `entityType = USER` is written for that user.
- AC7: Given a successful password change, when the response is returned, then the existing `users.refresh_token` is invalidated so that any previously issued refresh token cannot be used.
- AC8: Given a successful password change/reset or a role, branch, or activation change, then `users.session_version` is incremented atomically with the account update and all previously issued USER access tokens are rejected.

**Traceability:** FR-AUTH-011, FR-AUTH-012, FR-AUTH-013  
**Endpoints:** `PATCH /api/users/change-password`  
**Tests:** `tests/modules/auth/user-auth/change-password.test.ts`

##### Scenario S-AUTH-004: Password change revokes existing refresh tokens

**Given** an authenticated staff user with a stored `users.refresh_token`  
**When** the user submits `PATCH /api/users/change-password` with the correct current password and a valid new password  
**Then** the response is `200`  
**And** `users.password_hash` is replaced with the hash of the new password  
**And** `users.must_change_password` is set to `false`  
**And** `users.refresh_token` is set to `NULL`  
**And** a subsequent `POST /api/users/refresh` using the token issued before the password change returns `401`  

**Traceability:** FR-AUTH-013  
**Tests:** `tests/modules/auth/user-auth/change-password-revokes-refresh.test.ts`

---

#### US-AUTH-006: Staff user is blocked from protected routes until the initial password is changed

**As an** administrator
**I want** newly created staff users to be forced to change their temporary password
**So that** the temporary password issued at account creation cannot be reused

**Acceptance criteria**

- AC1: Given a user with `must_change_password = true` and a valid access token, when the user submits a request to any protected route other than `POST /api/users/login`, `POST /api/users/refresh`, `POST /api/users/logout`, and `PATCH /api/users/change-password`, then the response is `403` and no business action is performed.
- AC2: Given the same user, when the user submits `PATCH /api/auth/change-password` with a valid current and new password, then the response is `200` and `must_change_password` becomes `false`.
- AC3: Given the same user, after a successful password change, when the user submits the same protected request as in AC1, then the request is processed normally.

**Traceability:** FR-AUTH-014  
**Endpoints:** `POST /api/users/login`, `POST /api/users/refresh`, `POST /api/users/logout`, `GET /api/users/me`, `PATCH /api/users/change-password`  
**Tests:** `tests/modules/auth/user-auth/must-change-password-gate.test.ts`

---

### User management (`/api/users`)

#### US-AUTH-007: Admin or HR lists visible staff users with search and pagination

**As an** `ADMIN` or `HR` user
**I want** to list staff users with search and pagination
**So that** I can review the staff directory permitted for my role

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user, when the user submits `GET /api/users` with no query parameters, then the response is `200` with all staff roles represented, up to 20 users, and `meta` containing `{ page: 1, limit: 20, total, totalPages }`.
- AC2: Given the `search` query parameter, when the user submits `GET /api/users?search=ahmed`, then `data` contains only users whose searchable fields match `ahmed` and `meta.total` reflects the filtered count.
- AC3: Given the `page` and `limit` query parameters, when the user submits `GET /api/users?page=2&limit=10`, then `data` contains the second page of up to 10 users and `meta.page` is `2` and `meta.limit` is `10`.
- AC4: Given a `limit` greater than 100, when the request is validated, then the response is `400` with a validation error on the `limit` field.
- AC5: Given an authenticated `HR` user, when the user submits `GET /api/users`, then results and `meta.total` include only `HR` and regular employee roles (`BRANCH_MANAGER`, `FIELD_RESEARCHER`, `INVENTORY_MANAGER`, `FINANCE_MANAGER`, `PROJECT_MANAGER`, `DISTRIBUTOR`) and never include `ADMIN`.
- AC6: Given a request without a valid access token, when the request is processed, then the response is `401`.
- AC7: Given the response for any list item, when the body is inspected, then no item includes `passwordHash` or `refreshToken`.
- AC8: Given an authenticated user other than `ADMIN` or `HR`, when the user submits `GET /api/users`, then the response is `403`.

**Traceability:** FR-AUTH-015, FR-AUTH-016  
**Endpoints:** `GET /api/users`  
**Tests:** `tests/modules/auth/users/list.test.ts`

---

#### US-AUTH-008: Admin or HR reads a permitted staff user

**As an** `ADMIN` or `HR` user
**I want** to read a permitted staff user's details
**So that** I can review information allowed by my role

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and an existing user id, when the user submits `GET /api/users/{userId}`, then the response is `200` with the user's profile.
- AC2: Given an authenticated `HR` user and an existing target whose role is `HR` or a regular employee role, when the user submits `GET /api/users/{userId}`, then the response is `200` with the user's profile.
- AC3: Given an authenticated `HR` user and an existing target whose role is `ADMIN`, when the user submits `GET /api/users/{userId}`, then the response is `403`.
- AC4: Given a user id that does not correspond to any user, when the user submits `GET /api/users/{userId}`, then the response is `404` with the message `User not found`.
- AC5: Given a `{userId}` path segment that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `id` parameter.
- AC6: Given an authenticated user other than `ADMIN` or `HR`, when the user submits `GET /api/users/{userId}`, then the response is `403`.
- AC7: Given the response, when the body is inspected, then it does not include `passwordHash` or `refreshToken`.

**Traceability:** FR-AUTH-017  
**Endpoints:** `GET /api/users/{userId}`  
**Tests:** `tests/modules/auth/users/get.test.ts`

---

#### US-AUTH-009: Admin or HR creates a permitted staff user

**As an** `ADMIN` or `HR` user
**I want** to create a staff user account
**So that** the new user can log in with a temporary password and be forced to change it, within my role's assignment permissions

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and a valid payload (`fullName`, `email`, `role`, optional `branchId` except required for `BRANCH_MANAGER`, optional `phone`), when the user submits `POST /api/users`, then the response is `201` with the created user and a `temporaryPassword` field in the response body.
- AC2: Given a successful creation, when the response is returned, then `users.password_hash` holds the bcrypt hash of the temporary password and `users.must_change_password` is `true`.
- AC3: Given a successful creation, when the response is returned, then an audit row with `action = CREATE`, `entityType = USER`, and `newValues` containing the created user is written in the same transaction.
- AC4: Given an email that already exists on another user, when the request is processed, then the response is `409` with the message `User with this email already exists` and no user is created.
- AC5: Given an authenticated `HR` user and a payload whose `role` is `ADMIN` or `HR`, when the request is processed, then the response is `403` and no user is created.
- AC6: Given an authenticated `HR` user and a payload whose `role` is one of `BRANCH_MANAGER`, `FIELD_RESEARCHER`, `INVENTORY_MANAGER`, `FINANCE_MANAGER`, `PROJECT_MANAGER`, or `DISTRIBUTOR`, when the request is processed, then the user is created as in AC1.
- AC7: Given a payload that fails validation (`fullName` shorter than 3 or longer than 150 characters, invalid email, invalid role value, phone that does not match the Palestinian mobile format, `branchId` that is not a positive integer), when the request is validated, then the response is `400` with a validation error on the offending field.
- AC8: Given a `role` that is not one of the `UserRole` enum values (`ADMIN`, `HR`, `BRANCH_MANAGER`, `FIELD_RESEARCHER`, `INVENTORY_MANAGER`, `FINANCE_MANAGER`, `PROJECT_MANAGER`, `DISTRIBUTOR`), when the request is validated, then the response is `400` with a validation error on the `role` field.
- AC9: Given a non-`ADMIN`, non-`HR` authenticated staff user, when the user submits `POST /api/users`, then the response is `403`.
- AC10: Given a payload with `role = BRANCH_MANAGER` and no `branchId`, when the request is validated, then the response is `400` and no user is created.
- AC11: Given a payload with a positive-integer-string `branchId` that does not reference an existing branch, when the request is processed, then the response is `404` and no user is created.
- AC12: Given a payload with a regular employee role other than `BRANCH_MANAGER` and no `branchId`, when the request is processed, then the user may be created without a branch assignment.

**Traceability:** FR-AUTH-018, FR-AUTH-019, FR-AUTH-020  
**Endpoints:** `POST /api/users`  
**Tests:** `tests/modules/auth/users/create.test.ts`

##### Scenario S-AUTH-005: HR attempts to create a privileged account

**Given** an authenticated `HR` user
**When** the user submits `POST /api/users` with `role = ADMIN` or `HR` and an otherwise valid payload
**Then** the response is `403`
**And** no row is inserted into `users`
**And** no audit row is written

**Traceability:** FR-AUTH-020  
**Tests:** `tests/modules/auth/users/create-hr-forbidden.test.ts`

##### Scenario S-AUTH-006 — Temporary password is generated and returned once

**Given** an authenticated `ADMIN` user
**When** the user submits `POST /api/users` with an otherwise valid payload
**Then** the response is `201`
**And** the response body includes a `temporaryPassword` field
**And** the response body does not include `passwordHash`
**And** the created user's `must_change_password` is `true`
**And** the created user's `password_hash` is a bcrypt hash of the returned `temporaryPassword`

**Traceability:** FR-AUTH-019  
**Tests:** `tests/modules/auth/users/create-temporary-password.test.ts`

---

#### US-AUTH-010: Admin or HR updates a permitted staff profile

**As an** `ADMIN` or `HR` user
**I want** to update a staff user's profile
**So that** I can correct staff information within my role's permissions

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and an existing user id, when the user submits `PATCH /api/users/{userId}` with at least one permitted profile field (`fullName`, `email`, `role`, `branchId`, `phone`), then the response is `200` with the updated user. ADMIN may assign any `UserRole` to any target account.
- AC2: Given a successful update, when the response is returned, then an audit row with `action = UPDATE`, `entityType = USER`, `oldValues` containing the previous `role` and `branchId`, and `newValues` containing the updated user is written in the same transaction.
- AC3: Given an empty payload (`{}`), when the request is validated, then the response is `400` with the message `At least one field must be provided`.
- AC4: Given an `email` that already exists on another user, when the request is processed, then the response is `409` with the message `User with this email already exists` and no update is persisted.
- AC5: Given a `branchId` of `null` and a target whose resulting role is not `BRANCH_MANAGER`, when the request is validated, then the update clears the user's branch (a `null` value is accepted for `branchId`).
- AC6: Given a `{userId}` that does not correspond to any user, when the request is processed, then the response is `404` with the message `User not found`.
- AC7: Given an authenticated `HR` user and a regular employee target, when the user submits only `fullName`, `email`, `phone`, and/or `branchId`, then the response is `200` with the permitted fields updated.
- AC8: Given an authenticated `HR` user and an `HR` target, when the user submits only `fullName` and/or `phone`, then the response is `200` with the permitted fields updated.
- AC9: Given an authenticated `HR` user and a target whose current role is `ADMIN`, or a payload containing `role` for any target, when the request is processed, then the response is `403` and no update is persisted.
- AC10: Given an authenticated `HR` user and an `HR` target, when the payload contains `email` or `branchId`, then the response is `403` and no update is persisted.
- AC11: Given an update payload containing unsupported fields such as `isActive` or `permissions`, when the request is validated, then the response is `400` and no update is persisted.
- AC12: Given an authenticated user other than `ADMIN` or `HR`, when the user submits `PATCH /api/users/{userId}`, then the response is `403`.
- AC13: Given an existing `BRANCH_MANAGER`, when an update requests `branchId = null`, then the response is `400` and the existing branch assignment is unchanged.
- AC14: Given an update that changes a user's role to `BRANCH_MANAGER` without providing a branch and the target has no existing branch assignment, when the request is processed, then the response is `400` and the role is unchanged.
- AC15: Given an update that assigns a branch ID that does not reference an existing branch, when the request is processed, then the response is `404` and the update is not persisted.
- AC16: Given a user with any role other than `BRANCH_MANAGER`, when the role is updated to `BRANCH_MANAGER` while retaining or assigning a valid existing branch ID, then the update succeeds.

**Traceability:** FR-AUTH-021, FR-AUTH-022, FR-AUTH-023  
**Endpoints:** `PATCH /api/users/{userId}`  
**Tests:** `tests/modules/auth/users/update.test.ts`

##### Scenario S-AUTH-007: HR cannot change a user's role or administer an ADMIN account

**Given** an authenticated `HR` user
**And** an existing regular employee account
**When** the `HR` user submits `PATCH /api/users/{userId}` with a `role` field
**Then** the response is `403`
**And** no audit row is written
**And** the target's role remains unchanged

**Traceability:** FR-AUTH-023  
**Tests:** `tests/modules/auth/users/user-rbac.integration.test.ts`, `tests/modules/auth/users/user.policy.unit.test.ts`

---

#### US-AUTH-011: Admin or HR activates or deactivates a permitted staff user

**As an** `ADMIN` or `HR` user
**I want** to activate or deactivate a staff user
**So that** I can control whether the account can log in and refresh tokens

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and an existing user id, when the user submits `PATCH /api/users/{userId}/activate`, then the response is `200` with the updated user and `is_active = true`.
- AC1a: Given an authenticated `HR` user and a target whose current role is a regular employee role, when the user submits `PATCH /api/users/{userId}/activate`, then the response is `200` with `is_active = true`.
- AC2: Given a successful activation, when the response is returned, then an audit row with `action = ACTIVATE` and `entityType = USER` is written in the same transaction.
- AC3: Given an authenticated `ADMIN` user and an existing user id, when the user submits `PATCH /api/users/{userId}/deactivate`, then the response is `200` with the updated user and `is_active = false`.
- AC3a: Given an authenticated `HR` user and a target whose current role is a regular employee role, when the user submits `PATCH /api/users/{userId}/deactivate`, then the response is `200` with `is_active = false`.
- AC4: Given a successful deactivation, when the response is returned, then an audit row with `action = DEACTIVATE` and `entityType = USER` is written in the same transaction.
- AC5: Given a successful deactivation, when a subsequent `POST /api/auth/login` is submitted for that user with correct credentials, then the response is `401` with the message `Invalid email or password`.
- AC6: Given a successful deactivation, when a subsequent `POST /api/auth/refresh` is submitted with that user's existing refresh token, then the response is `401` with the message `Invalid refresh token`.
- AC7: Given a `{userId}` that does not correspond to any user, when the request is processed, then the response is `404` with the message `User not found`.
- AC8: Given an authenticated `HR` user and a target whose current role is `ADMIN` or `HR`, when the user submits either activation or deactivation, then the response is `403` and the account status is unchanged.
- AC9: Given an authenticated user other than `ADMIN` or `HR`, when the user submits either activation or deactivation, then the response is `403`.

**Traceability:** FR-AUTH-024, FR-AUTH-025, FR-AUTH-026  
**Endpoints:** `PATCH /api/users/{userId}/activate`, `PATCH /api/users/{userId}/deactivate`  
**Tests:** `tests/modules/auth/users/activate.test.ts`, `tests/modules/auth/users/deactivate.test.ts`

---

#### US-AUTH-012: Authenticated staff user updates their own avatar

**As an** authenticated staff user
**I want** to upload a new avatar image
**So that** my profile reflects a current picture

**Acceptance criteria**

- AC1: Given an authenticated staff user and a valid image file, when the user submits `PATCH /api/users/me/avater` as `multipart/form-data`, then the file is uploaded to Cloudinary and the response is `200` with the updated user whose `avatarUrl` points to the uploaded asset.
- AC2: Given a successful upload, when the response is returned, then an audit row with `action = UPDATE`, `entityType = USER`, `oldValues` containing the previous `avatarUrl`, and `newValues` containing the new `avatarUrl` is written in the same transaction.
- AC3: Given a request without a file,  or with a file that is larger than 5M or is not included in the allowed mimetypes `image/jpeg`, `image/png` or `image/webp` when the request is processed, then the response is `400` with a validation error indicating the file is required.
- AC4: Given a request with a file that is larger than 5M or is not included in the allowed mimetypes `image/jpeg`, `image/png` or `image/webp` when the request is processed, then the response is `400` with a validation error.  
- AC5: Given a request without a valid access token, when the request is processed, then the response is `401`.
- AC6: Given a successful upload, when the response is returned, then the response body does not include `passwordHash` or `refreshToken`.

**Traceability:** FR-AUTH-027  
**Endpoints:** `PATCH /api/users/me/avater`  
**Tests:** `tests/modules/auth/users/update-avatar.test.ts`

---

## 3.1.2 Scenarios for complex flows (Given/When/Then)

### S-AUTH-001: Failed login writes an audit row without a user context

See under US-AUTH-001.

### S-AUTH-002: Failed login for an inactive account still writes an audit row with the branch

See under US-AUTH-001.

### S-AUTH-003: Reuse of a rotated refresh token is rejected

See under US-AUTH-002.

### S-AUTH-004: Password change revokes existing refresh tokens

See under US-AUTH-005.

### S-AUTH-005: HR attempts to create an ADMIN account

See under US-AUTH-009.

### S-AUTH-006: Temporary password is generated and returned once

See under US-AUTH-009.

### S-AUTH-007: HR attempts to update a target user whose current role is ADMIN

See under US-AUTH-010.

---

## 3.1.3 Traceability Table (FR-ID ↔ story ↔ endpoint ↔ test)

| FR-ID | Story | Endpoints | Tests |
|---|---|---|---|
| FR-AUTH-001 | US-AUTH-001 | `POST /api/auth/login` | `tests/modules/auth/user-auth/login.test.ts` |
| FR-AUTH-002 | US-AUTH-001 | `POST /api/auth/login` | `tests/modules/auth/user-auth/login.test.ts` |
| FR-AUTH-003 | US-AUTH-001 | `POST /api/auth/login` | `tests/modules/auth/user-auth/login.test.ts`, `tests/modules/auth/user-auth/login-failed-audit.test.ts`, `tests/modules/auth/user-auth/login-inactive-audit.test.ts` |
| FR-AUTH-004 | US-AUTH-001 | `POST /api/auth/login` | `tests/modules/auth/user-auth/login.test.ts` |
| FR-AUTH-005 | US-AUTH-001 | `POST /api/auth/login` | `tests/modules/auth/user-auth/login.test.ts` |
| FR-AUTH-006 | US-AUTH-002 | `POST /api/auth/refresh` | `tests/modules/auth/user-auth/refresh.test.ts` |
| FR-AUTH-007 | US-AUTH-002 | `POST /api/auth/refresh` | `tests/modules/auth/user-auth/refresh.test.ts`, `tests/modules/auth/user-auth/refresh-reuse.test.ts` |
| FR-AUTH-008 | US-AUTH-002 | `POST /api/auth/refresh` | `tests/modules/auth/user-auth/refresh.test.ts` |
| FR-AUTH-009 | US-AUTH-003 | `POST /api/auth/logout` | `tests/modules/auth/user-auth/logout.test.ts` |
| FR-AUTH-010 | US-AUTH-004 | `GET /api/auth/me` | `tests/modules/auth/user-auth/me.test.ts` |
| FR-AUTH-011 | US-AUTH-005 | `PATCH /api/auth/change-password` | `tests/modules/auth/user-auth/change-password.test.ts` |
| FR-AUTH-012 | US-AUTH-005 | `PATCH /api/auth/change-password` | `tests/modules/auth/user-auth/change-password.test.ts` |
| FR-AUTH-013 | US-AUTH-005 | `PATCH /api/auth/change-password` | `tests/modules/auth/user-auth/change-password.test.ts`, `tests/modules/auth/user-auth/change-password-revokes-refresh.test.ts` |
| FR-AUTH-014 | US-AUTH-006 | `POST /api/auth/login`, `POST /api/auth/refresh`, `POST /api/auth/logout`, `GET /api/auth/me`, `PATCH /api/auth/change-password` | `tests/modules/auth/user-auth/must-change-password-gate.test.ts` |
| FR-AUTH-015 | US-AUTH-007 | `GET /api/users` | `tests/modules/auth/users/user-rbac.integration.test.ts`, `tests/modules/auth/users/user.policy.unit.test.ts` |
| FR-AUTH-016 | US-AUTH-007 | `GET /api/users` | `tests/modules/auth/users/user-rbac.integration.test.ts` |
| FR-AUTH-017 | US-AUTH-008 | `GET /api/users/{userId}` | `tests/modules/auth/users/user-rbac.integration.test.ts`, `tests/modules/auth/users/user.policy.unit.test.ts` |
| FR-AUTH-018 | US-AUTH-009 | `POST /api/users` | `tests/modules/auth/users/user-rbac.integration.test.ts`, `tests/modules/auth/users/user.policy.unit.test.ts` |
| FR-AUTH-019 | US-AUTH-009 | `POST /api/users` | `tests/modules/auth/users/create.test.ts`, `tests/modules/auth/users/create-temporary-password.test.ts` |
| FR-AUTH-020 | US-AUTH-009, US-AUTH-010 | `GET /api/users`, `GET /api/users/{userId}`, `POST /api/users`, `PATCH /api/users/{userId}` | `tests/modules/auth/users/user-rbac.integration.test.ts`, `tests/modules/auth/users/user.policy.unit.test.ts` |
| FR-AUTH-021 | US-AUTH-010 | `PATCH /api/users/{userId}` | `tests/modules/auth/users/user-rbac.integration.test.ts`, `tests/modules/auth/users/user.policy.unit.test.ts` |
| FR-AUTH-022 | US-AUTH-010 | `PATCH /api/users/{userId}` | `tests/modules/auth/users/update.test.ts` |
| FR-AUTH-023 | US-AUTH-010 | `PATCH /api/users/{userId}` | `tests/modules/auth/users/user-rbac.integration.test.ts`, `tests/modules/auth/users/user.policy.unit.test.ts` |
| FR-AUTH-024 | US-AUTH-011 | `PATCH /api/users/{userId}/activate` | `tests/modules/auth/users/user-rbac.integration.test.ts`, `tests/modules/auth/users/user.policy.unit.test.ts` |
| FR-AUTH-025 | US-AUTH-011 | `PATCH /api/users/{userId}/deactivate` | `tests/modules/auth/users/user-rbac.integration.test.ts`, `tests/modules/auth/users/user.policy.unit.test.ts` |
| FR-AUTH-026 | US-AUTH-011 | `PATCH /api/users/{userId}/activate`, `PATCH /api/users/{userId}/deactivate` | `tests/modules/auth/users/activate.test.ts`, `tests/modules/auth/users/deactivate.test.ts` |
| FR-AUTH-027 | US-AUTH-012 | `PATCH /api/users/me/avater` | `tests/modules/auth/users/update-avatar.test.ts` |
| FR-AUTH-028 | US-AUTH-010 | `PATCH /api/users/{userId}` | `tests/modules/auth/users/user.schema.unit.test.ts` |
| FR-AUTH-029 | US-AUTH-009, US-AUTH-010 | `POST /api/users`, `PATCH /api/users/{userId}` | `tests/modules/auth/users/user-branch-assignment.integration.test.ts`, `tests/modules/auth/users/user.schema.unit.test.ts` |

---

## 3.1.4 Functional Requirements (reference list)

The FRs referenced in the traceability table are listed here for convenience. The ID is the stable reference; the text is the requirement statement.

| FR-ID | Requirement |
|---|---|
| FR-AUTH-001 | The system shall authenticate a staff user with a valid email and password and return an access token and a refresh token. |
| FR-AUTH-002 | The system shall record the last login timestamp on successful staff authentication. |
| FR-AUTH-003 | The system shall write an audit row for both successful (`LOGIN`) and failed (`LOGIN_FAILED`) staff login attempts. |
| FR-AUTH-004 | The system shall reject staff login when the account is inactive. |
| FR-AUTH-005 | The system shall store the refresh token as a hash, never as the raw token. |
| FR-AUTH-006 | The system shall issue a new access token and rotate the refresh token when a valid refresh token is presented. |
| FR-AUTH-007 | The system shall reject a refresh token that does not match the stored hash, is expired, is malformed, or belongs to an inactive user. |
| FR-AUTH-008 | The system shall not write an audit row for token refreshes. |
| FR-AUTH-009 | The system shall invalidate the stored refresh token on logout and write an audit row with `action = LOGOUT`. |
| FR-AUTH-010 | The system shall return the authenticated staff user's own profile without password or refresh-token fields. |
| FR-AUTH-011 | The system shall allow a staff user to change their own password when the current password matches. |
| FR-AUTH-012 | The system shall enforce the password policy on the new password for staff password changes. |
| FR-AUTH-013 | The system shall invalidate the stored refresh token when a staff user changes their password, and shall write an audit row with `action = CHANGE_PASSWORD`. |
| FR-AUTH-014 | The system shall block a staff user with `must_change_password = true` from protected routes other than the auth endpoints and the change-password endpoint. |
| FR-AUTH-015 | The system shall list staff users with pagination (`page` default 1, `limit` default 20, maximum 100), restricting `HR` results and counts to `HR` and regular employee roles. |
| FR-AUTH-016 | The system shall allow searching staff users by a search term while preserving the caller's role-based visibility scope. |
| FR-AUTH-017 | The system shall return a single staff user by id when the caller may view its role, or `404` when no user exists for the id. `HR` shall receive `403` for `ADMIN` accounts. |
| FR-AUTH-018 | The system shall allow `ADMIN` to create any `UserRole` and `HR` to create only `BRANCH_MANAGER`, `FIELD_RESEARCHER`, `INVENTORY_MANAGER`, `FINANCE_MANAGER`, `PROJECT_MANAGER`, or `DISTRIBUTOR` users. |
| FR-AUTH-019 | The system shall generate a temporary password on staff user creation, store its hash, return the temporary password once, and set `must_change_password = true`. |
| FR-AUTH-020 | The system shall prevent `HR` from viewing or managing `ADMIN` accounts, creating `HR` accounts, and changing any user's role. `HR` may update only `fullName` and `phone` on another `HR` account. |
| FR-AUTH-021 | The system shall allow `ADMIN` to update any user profile fields supported by the endpoint and any user's role, and shall allow `HR` to update permitted employee profile fields when at least one field is provided, subject to the branch-manager assignment invariant. |
| FR-AUTH-022 | The system shall reject a staff user update when the target email already belongs to another user. |
| FR-AUTH-023 | The system shall prevent `HR` from updating an `ADMIN` account or changing any user's role, and shall restrict HR-account updates to `fullName` and `phone`; regular employee updates may include `fullName`, `email`, `phone`, and `branchId`, without removing a `BRANCH_MANAGER`'s required branch assignment. |
| FR-AUTH-024 | The system shall allow `ADMIN` to activate any user and `HR` to activate regular employee accounts only, writing an audit row with `action = ACTIVATE`. |
| FR-AUTH-025 | The system shall allow `ADMIN` to deactivate any user and `HR` to deactivate regular employee accounts only, writing an audit row with `action = DEACTIVATE`. |
| FR-AUTH-026 | The system shall prevent a deactivated staff user from logging in or refreshing tokens. |
| FR-AUTH-027 | The system shall allow an authenticated staff user to upload and set their own avatar, writing an audit row with the old and new `avatarUrl`. |
| FR-AUTH-028 | The system shall reject unsupported user update fields, including direct `isActive` or `permissions` changes, and shall require account status changes to use the authorized activation/deactivation operations. |
| FR-AUTH-029 | The system shall require every `BRANCH_MANAGER` account to have a `branchId` referencing an existing branch at creation and after every user update, including updates that assign the `BRANCH_MANAGER` role; the `branchId` column remains nullable for other user roles. |

---

## 3.1.5 Password recovery and email verification

| User story | Required behavior |
|---|---|
| USER forgot password | `POST /api/users/forgot-password` is public, rate-limited, normalizes email, and returns a generic success response whether or not a matching active verified account exists. |
| USER reset password | `POST /api/users/reset-password` accepts a 64-character token and password-policy-compliant password. It is public, purpose/principal scoped, expires after 15 minutes, is single-use, consumes atomically, clears refresh sessions, increments `session_version`, and sets `mustChangePassword=false`. |
| USER email verification | `POST /api/users/verify-email` accepts a 64-character token and marks the exact USER email verified; it does not activate, authorize, or grant roles. |
| USER resend verification | `POST /api/users/resend-verification` is public, generic, rate-limited, and rotates unused verification tokens for active unverified USER accounts. |
| DONOR forgot/reset/verify/resend | The same four workflows exist under `/api/donors` with `DONOR` principal isolation and donor-specific session invalidation. |
| FAMILY exclusion | FAMILY accounts have no email fields or password-recovery/email-verification routes. |

Security acceptance criteria:

- Raw recovery and verification tokens are never stored, returned, logged, or included in audit records.
- Database rows store only SHA-256 token hashes.
- Password reset and email verification tokens are purpose-separated and principal-separated.
- Invalid, expired, consumed, cross-purpose, and cross-principal tokens return `400`.
- Existing USER/DONOR accounts are migrated with `emailVerifiedAt` set, as approved for rollout.
- Newly created or newly changed USER/DONOR email addresses start unverified and receive a verification link.
- Password reset and password change increment the persisted USER/DONOR `session_version` and clear refresh sessions atomically. All previously issued USER/DONOR access tokens are rejected; USER/DONOR JWTs without a numeric version are invalid. FAMILY authentication and JWT claims do not use session versions.
- Email provider failures do not reveal account existence or provider details to API clients.
- Resend and forgot endpoints return generic success responses for existing and nonexistent emails.

---

## 3.1.6 Known gaps and notes

- **No audit row on refresh:** the service explicitly skips audit on token refresh to prevent database bloat. This is captured in FR-AUTH-008 and in US-AUTH-002 AC7.
- **`GET /api/auth/me` does not return `mustChangePassword` for a user who has just changed their password without a refresh:** the `me` handler reads the user record; if the response shape changes, this story's acceptance criteria should be updated accordingly.

---

