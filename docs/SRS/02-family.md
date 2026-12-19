# Family — Functional Requirements

**Module:** `src/modules/family/`  
**Submodules:** `family-auth`, `families`, `family-members`, `family-assessments`, `family-requests`  
**Endpoints covered:** 27 (see `docs/API-specification.md`)  
**Authorization reference:** [`docs/users-and-roles-specification.md`]("../users-and-roles-specification.md") §4.3, §4.4  
**Stories:** 22 · **Scenarios:** 14 · **FRs:** 52

---

## 3.2.1 User Stories (with acceptance criteria)

### Family authentication (`/families`)

#### US-FAM-001: Family principal logs in with public id and password

**As a** family principal
**I want** to authenticate with my public id and password
**So that** I can view my family record and submit update requests

**Acceptance criteria**

- AC1: Given a family record and a correct password, when the client submits `POST /families/login` with a valid `publicId` and `password`, then the response is `200` with `accessToken`, `refreshToken`, and `mustChangePassword`.
- AC2: Given a successful login, when the response is returned, then `families.refresh_token` is set to the hash of the returned refresh token and an audit row with `action = LOGIN` and `entityType = FAMILY` is written for that family.
- AC3: Given an unknown `publicId` or an incorrect password, when the client submits `POST /families/login`, then the response is `401` with the message `Invalid family ID or password` and an audit row with `action = LOGIN_FAILED` and `entityType = FAMILY` is written with the attempted publicId and timestamp in `newValues`.
- AC4: Given a login request whose `publicId` is empty, when the request is validated, then the response is `400` with a validation error on the `publicId` field.
- AC5: Given a login request whose `password` is empty, when the request is validated, then the response is `400` with a validation error on the `password` field.
- AC6: Given a successful login for a family with `must_change_password = true`, when the response is returned, then `mustChangePassword` is `true` in the response body.

**Traceability:** FR-FAM-001, FR-FAM-002, FR-FAM-003, FR-FAM-004  
**Endpoints:** `POST /families/login`  
**Tests:** `tests/modules/family/family-auth/login.test.ts`

##### Scenario S-FAM-001: Failed family login writes an audit row without a family context

**Given** no family exists with public id `FAM-UNKNOWN`  
**When** the client submits `POST /families/login` with that public id and any password  
**Then** the response is `401` with the message `Invalid family ID or password`  
**And** an audit row is written with `user_id = NULL`, `principal_type = FAMILY`, `action = LOGIN_FAILED`, `entity_type = FAMILY`, and `new_values` containing the attempted public id and timestamp

**Traceability:** FR-FAM-003  
**Tests:** `tests/modules/family/family-auth/login-failed-audit.test.ts`

---

#### US-FAM-002: Family principal refreshes an expired access token

**As a** family principal
**I want** to exchange a valid refresh token for a new access token
**So that** I can keep using the family routes without logging in again

**Acceptance criteria**

- AC1: Given a valid, unexpired refresh token that matches the stored hash for a family, when the client submits `POST /families/refresh`, then the response is `200` with a new `accessToken` and a new `refreshToken`.
- AC2: Given a successful refresh, when the response is returned, then `families.refresh_token` is replaced with the hash of the new refresh token and the old hash is no longer accepted.
- AC3: Given an invalid, malformed, or expired refresh token, when the client submits `POST /families/refresh`, then the response is `401` with the message `Invalid refresh token`.
- AC4: Given a refresh token whose `principalType` is not `FAMILY`, when the client submits `POST /families/refresh`, then the response is `401` with the message `Invalid refresh token`.
- AC5: Given a refresh token whose subject does not match the family stored against the token hash, when the client submits `POST /families/refresh`, then the response is `401` with the message `Invalid refresh token`.
- AC6: Given a successful refresh, when the response is returned, then no audit row is written (token refreshes are intentionally not audited).

**Traceability:** FR-FAM-005, FR-FAM-006  
**Endpoints:** `POST /families/refresh`  
**Tests:** `tests/modules/family/family-auth/refresh.test.ts`

##### Scenario S-FAM-002: Reuse of a rotated family refresh token is rejected

**Given** a family principal holds refresh token `R1`  
**And** `R1` has already been used once and rotated to `R2`  
**When** the client submits `POST /families/refresh` with `R1`  
**Then** the response is `401` with the message `Invalid refresh token`  
**And** `families.refresh_token` remains `hash(R2)`

**Traceability:** FR-FAM-006  
**Tests:** `tests/modules/family/family-auth/refresh-reuse.test.ts`

---

#### US-FAM-003: Family principal logs out

**As a** family principal
**I want** to end my session
**So that** my refresh token can no longer be used

**Acceptance criteria**

- AC1: Given an authenticated family principal, when the client submits `POST /families/logout`, then the response is `200` with `{ message: "Logged out successfully" }`.
- AC2: Given a successful logout, when the response is returned, then `families.refresh_token` is set to `NULL` and an audit row with `action = LOGOUT` and `entityType = FAMILY` is written.
- AC3: Given a successful logout, when the client submits `POST /families/refresh` with the previously issued refresh token, then the response is `401`.
- AC4: Given a request to `POST /families/logout` without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-FAM-007  
**Endpoints:** `POST /families/logout`  
**Tests:** `tests/modules/family/family-auth/logout.test.ts`

---

#### US-FAM-004: Family principal retrieves their own profile

**As a** family principal
**I want** to read my family profile
**So that** I can confirm the data the branch has on file

**Acceptance criteria**

- AC1: Given an authenticated family principal, when the client submits `GET /families/me`, then the response is `200` with the family profile (id, publicId, branchId, primaryPhone, emergencyPhone, originalAddress, currentAddress, status, mustChangePassword, verifiedAt, createdAt).
- AC2: Given the response for `GET /families/me`, when the body is inspected, then it does not include `passwordHash` or `refreshToken`.
- AC3: Given a request to `GET /families/me` without a valid access token, when the request is processed, then the response is `401`.
- AC4: Given a family principal whose record has been soft-deleted, when the client submits `GET /families/me`, then the response is `404` with the message `Family not found`.

**Traceability:** FR-FAM-008  
**Endpoints:** `GET /families/me`  
**Tests:** `tests/modules/family/family-auth/me.test.ts`

---

#### US-FAM-005: Family principal changes their password

**As a** family principal
**I want** to change my password
**So that** I can clear the `mustChangePassword` flag and secure my account

**Acceptance criteria**

- AC1: Given an authenticated family principal and a correct current password, when the client submits `PATCH /families/password` with a new password that satisfies the password policy, then the response is `200` with `{ message: "Password changed successfully" }`.
- AC2: Given a correct current password, when the change succeeds, then `families.password_hash` is replaced with the hash of the new password and `families.must_change_password` is set to `false`.
- AC3: Given an incorrect current password, when the client submits `PATCH /families/password`, then the response is `400` with the message `Current password is incorrect` and no change is persisted.
- AC4: Given a new password that fails the password policy, when the request is validated, then the response is `400` with a validation error on the `newPassword` field.
- AC5: Given a successful password change, when the response is returned, then an audit row with `action = CHANGE_PASSWORD` and `entityType = FAMILY` is written for that family.
- AC6: Given a request to `PATCH /families/password` without a valid access token, when the request is processed, then the response is `401`.

**Traceability:** FR-FAM-009, FR-FAM-010  
**Endpoints:** `PATCH /families/password`  
**Tests:** `tests/modules/family/family-auth/change-password.test.ts`

---

#### US-FAM-006: Family principal is blocked from protected routes until the initial password is changed

**As an** administrator
**I want** newly created family principals to be forced to change their temporary password
**So that** the temporary password issued at family creation cannot be reused

**Acceptance criteria**

- AC1: Given a family principal with `must_change_password = true` and a valid access token, when the client submits a request to any protected family route other than `POST /families/login`, `POST /families/refresh`, `POST /families/logout`, and `PATCH /families/password`, then the response is `403` and no business action is performed.
- AC2: Given the same family principal, when the client submits `PATCH /families/password` with a valid current and new password, then the response is `200` and `must_change_password` becomes `false`.
- AC3: Given the same family principal, after a successful password change, when the client submits the same protected request as in AC1, then the request is processed normally.

**Traceability:** FR-FAM-011  
**Endpoints:** `POST /families/login`, `POST /families/refresh`, `POST /families/logout`, `GET /families/me`, `PATCH /families/password`  
**Tests:** `tests/modules/family/family-auth/must-change-password-gate.test.ts`

---

### Families (`/families`)

#### US-FAM-007: Staff user creates a family record

**As an** `ADMIN`, `BRANCH_MANAGER`, or `FIELD_RESEARCHER` user
**I want** to create a family record with a temporary password
**So that** the family can log in and track their data

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN`, `BRANCH_MANAGER`, or `FIELD_RESEARCHER` user and a valid payload (`branchId`, `primaryPhone`, optional `emergencyPhone`, `originalAddress`, `currentAddress`), when the user submits `POST /families`, then the response is `201` with the created family and a `temporaryPassword` in the response body.
- AC2: Given a successful creation, when the response is returned, then the family is created with `status = PENDING`, `must_change_password = true`, a generated `publicId`, and `password_hash` holding the bcrypt hash of the returned temporary password.
- AC3: Given a successful creation, when the response is returned, then an audit row with `action = CREATE` and `entityType = FAMILY` is written in the same transaction.
- AC4: Given a `primaryPhone` that already exists on another family, when the request is processed, then the response is `409` with the message `Family with this primary phone already exists` and no family is created.
- AC5: Given an `emergencyPhone` that already exists on another family, when the request is processed, then the response is `409` with the message `Family with this emergency phone already exists` and no family is created.
- AC6: Given a `branchId` that does not correspond to an existing branch, when the request is processed, then the response is `404` with the message `Branch not found`.
- AC7: Given a `BRANCH_MANAGER` whose `branchId` does not match the payload's `branchId`, when the request is processed, then the response is `403` with the message `Forbidden`.
- AC8: Given a payload that fails validation (`branchId` not a positive integer, invalid phone, `primaryPhone` missing, invalid `governorate` value, `city` shorter than 3 or longer than 100 characters, `neighborhood` shorter than 3 or longer than 200 characters, `street` or `nearbyLandmark` longer than 200 characters, `additionalDetails` longer than 1000 characters), when the request is validated, then the response is `400` with a validation error on the offending field.
- AC9: Given a non-`ADMIN`, non-`BRANCH_MANAGER`, non-`FIELD_RESEARCHER` authenticated staff user, when the user submits `POST /families`, then the response is `403`.

**Traceability:** FR-FAM-012, FR-FAM-013, FR-FAM-014, FR-FAM-015  
**Endpoints:** `POST /families`  
**Tests:** `tests/modules/family/families/create.test.ts`

##### Scenario S-FAM-003: Family creation sets initial state and returns the temporary password once

**Given** an authenticated `ADMIN` user  
**When** the user submits `POST /families` with an otherwise valid payload  
**Then** the response is `201`  
**And** the response body includes a `temporaryPassword` field  
**And** the response body does not include `passwordHash`  
**And** the created family has `status = PENDING`, `must_change_password = true`, and a generated `publicId`  
**And** the created family's   `password_hash` is a bcrypt hash of the returned `temporaryPassword`

**Traceability:** FR-FAM-013  
**Tests:** `tests/modules/family/families/create-temporary-password.test.ts`

##### Scenario S-FAM-004: Branch manager tries to create a family in another branch

**Given** an authenticated `BRANCH_MANAGER` whose `branchId` is `111`  
**When** the user submits `POST /families` with `branchId = 222` and an otherwise valid payload  
**Then** the response is `403` with the message `Forbidden`  
**And** no family is created  
**And** no audit row is written  

**Traceability:** FR-FAM-015  
**Tests:** `tests/modules/family/families/create-branch-forbidden.test.ts`

---

#### US-FAM-008: Staff user lists families with filters and pagination

**As an** `ADMIN`, `BRANCH_MANAGER`, or `FIELD_RESEARCHER` user
**I want** to list families with filters and pagination
**So that** I can browse the beneficiary register

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user, when the user submits `GET /families` with no query parameters, then the response is `200` with `data` containing up to 20 families and `meta` containing `{ page: 1, limit: 20, total, totalPages }`.
- AC2: Given the `status` query parameter, when the user submits `GET /families?status=PENDING`, then `data` contains only families with `status = PENDING` and `meta.total` reflects the filtered count.
- AC3: Given the `branchId` query parameter, when the `ADMIN` user submits `GET /families?branchId=111`, then `data` contains only families in branch `111`.
- AC4: Given the `primaryPhone` query parameter, when the user submits `GET /families?primaryPhone=0599...`, then `data` contains only families whose `primaryPhone` matches.
- AC5: Given a `BRANCH_MANAGER` user, when the user submits `GET /families` without a `branchId` filter, then the result is automatically restricted to the caller's branch (`families.branch_id = user.branch_id`).
- AC6: Given a `BRANCH_MANAGER` user whose `branchId` is `111`, when the user submits `GET /families?branchId=222`, then the response is `403` with the message `Forbidden`.
- AC7: Given a `BRANCH_MANAGER` user whose `branchId` is `NULL`, when the user submits `GET /families`, then the response is `403` with the message `Forbidden`.
- AC8: Given a `page` and `limit` in the query, when the user submits `GET /families?page=2&limit=10`, then `data` contains the second page of up to 10 families and `meta.page` is `2`.
- AC9: Given a `limit` greater than 100, when the request is validated, then the response is `400` with a validation error on the `limit` field.
- AC10: Given a non-`ADMIN`, non-`BRANCH_MANAGER`, non-`FIELD_RESEARCHER` authenticated staff user, when the user submits `GET /families`, then the response is `403`.

**Traceability:** FR-FAM-016, FR-FAM-017, FR-FAM-018  
**Endpoints:** `GET /families`  
**Tests:** `tests/modules/family/families/list.test.ts`

---

#### US-FAM-009: Staff user or family principal reads a single family

**As an** `ADMIN`, `BRANCH_MANAGER` or `FIELD_RESEARCHER`
**I want** to read a single family record
**So that** I can view the family's details

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and an existing family id, when the user submits `GET /families/{familyId}`, then the response is `200` with the family record.
- AC2: Given an authenticated `BRANCH_MANAGER` whose `branchId` matches the family's `branchId`, when the user submits `GET /families/{familyId}`, then the response is `200` with the family record.
- AC3: Given a `BRANCH_MANAGER` whose `branchId` does not match the family's `branchId`, when the user submits `GET /families/{familyId}`, then the response is `403` with the message `Forbidden`.
- AC4: Given an authenticated `FIELD_RESEARCHER`, when the user submits `GET /families/{familyId}`, then the response is `200` with the family record.
- AC5: Given a `{familyId}` that does not correspond to any non-deleted family, when the request is processed, then the response is `404` with the message `Family not found`.
- AC6: Given a `{familyId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the `familyId` parameter.

**Traceability:** FR-FAM-019, FR-FAM-020, FR-FAM-021  
**Endpoints:** `GET /families/{familyId}`  
**Tests:** `tests/modules/family/families/get.test.ts`

##### Scenario S-FAM-005: Branch manager accesses another branch's family's record

**Given** an authenticated family principal whose `id=11` and `brnachId` is `222`  
**and** a branch manger with `branchId=111`  
**and** another branch exist with `id=222`  
**When** this branch manager with `branchId=111` submits `GET /families/11`  
**Then** the response is `403` with the message `Forbidden`  
**And** no family data for family `11` appears in the response

**Traceability:** FR-FAM-020  
**Tests:** `tests/modules/family/families/get-self-forbidden.test.ts`

---

#### US-FAM-010: Staff user updates a family record

**As an** `ADMIN`, `BRANCH_MANAGER`, or `FIELD_RESEARCHER` user
**I want** to update a family record
**So that** I can correct the family's data as new information arrives

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and an existing family id, when the user submits `PATCH /families/{familyId}` with at least one field (`branchId`, `primaryPhone`, `emergencyPhone`, `password`, `originalAddress`, `currentAddress`), then the response is `200` with the updated family.
- AC2: Given a successful update, when the response is returned, then an audit row with `action = UPDATE` and `entityType = FAMILY` is written in the same transaction, with `oldValues` containing the previous family aggregate and `newValues` containing the updated family.
- AC3: Given a `BRANCH_MANAGER` whose `branchId` does not match the family's `branchId`, when the user submits `PATCH /families/{familyId}`, then the response is `403` with the message `Forbidden`.
- AC4: Given a `BRANCH_MANAGER` who changes `branchId` to a branch that is not their own, when the request is processed, then the response is `403` with the message `Forbidden`.
- AC5: Given a `FIELD_RESEARCHER` and a family whose `status` is not `PENDING`, when the user submits `PATCH /families/{familyId}`, then the response is `400` with the message `Field researchers can only edit pending families`.
- AC6: Given a `primaryPhone` that already exists on another family, when the request is processed, then the response is `409` with the message `Family with this primary phone already exists` and no update is persisted.
- AC7: Given an `emergencyPhone` that already exists on another family, when the request is processed, then the response is `409` with the message `Family with this emergency phone already exists` and no update is persisted.
- AC8: Given a `branchId` that does not correspond to an existing branch, when the request is processed, then the response is `404` with the message `Branch not found`.
- AC9: Given a `password` field in the payload, when the request is processed, then the new password is hashed and stored, and `must_change_password` is set to `false` for the family.
- AC10: Given a family principal, when the client submits `PATCH /families/{familyId}`, then the response is `403` with the message `Forbidden`.
- AC11: Given a `{familyId}` that does not correspond to any family, when the request is processed, then the response is `404` with the message `Family not found`.
- AC12: Given a payload that fails validation on any field, when the request is validated, then the response is `400` with a validation error on the offending field.

**Traceability:** FR-FAM-022, FR-FAM-023, FR-FAM-024, FR-FAM-025  
**Endpoints:** `PATCH /families/{familyId}`  
**Tests:** `tests/modules/family/families/update.test.ts`

##### Scenario S-FAM-006: Field researcher edits a verified family

**Given** an authenticated `FIELD_RESEARCHER`  
**And** an existing family whose `status` is `VERIFIED`  
**When** the user submits `PATCH /families/{familyId}` with any field  
**Then** the response is `400` with the message `Field researchers can only edit pending families`  
**And** no update is persisted  
**And** no audit row is written

**Traceability:** FR-FAM-024  
**Tests:** `tests/modules/family/families/update-field-researcher-non-pending.test.ts`

---

#### US-FAM-011: Staff user verifies a family

**As an** `ADMIN` or `BRANCH_MANAGER` user
**I want** to verify a pending family
**So that** the family can receive aid

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `BRANCH_MANAGER` user and a family whose `status = PENDING`, when the user submits `PATCH /families/{familyId}/verify`, then the response is `200` with the family record, `status = VERIFIED`, `verified_by_id` set to the acting user's id, and `verified_at` set to the current timestamp.
- AC2: Given a successful verification, when the response is returned, then an audit row with `action = VERIFY` and `entityType = FAMILY` is written in the same transaction, with `oldValues` containing `{ status: "PENDING" }` and `newValues` containing `{ status: "VERIFIED" }`.
- AC3: Given a family whose `status = VERIFIED`, when the user submits `PATCH /families/{familyId}/verify`, then the response is `400` with the message `Family is already verified`.
- AC4: Given a family whose `status = REJECTED`, when the user submits `PATCH /families/{familyId}/verify`, then the response is `400` with the message `Rejected family cannot be verified`.
- AC5: Given a `BRANCH_MANAGER` whose `branchId` does not match the family's `branchId`, when the user submits `PATCH /families/{familyId}/verify`, then the response is `403` with the message `Forbidden`.
- AC6: Given a `FIELD_RESEARCHER` or any other non-`ADMIN`, non-`BRANCH_MANAGER` user, when the user submits `PATCH /families/{familyId}/verify`, then the response is `403`.
- AC7: Given a `{familyId}` that does not correspond to any family, when the request is processed, then the response is `404` with the message `Family not found`.

**Traceability:** FR-FAM-026, FR-FAM-027  
**Endpoints:** `PATCH /families/{familyId}/verify`  
**Tests:** `tests/modules/family/families/verify.test.ts`

##### Scenario S-FAM-007: Verify a rejected family is refused

**Given** an authenticated `ADMIN` user  
**And** a family whose `status = REJECTED`  
**When** the user submits `PATCH /families/{familyId}/verify`  
**Then** the response is `400` with the message `Rejected family cannot be verified`  
**And** the family's `status` remains `REJECTED`  
**And** no audit row is written

**Traceability:** FR-FAM-027  
**Tests:** `tests/modules/family/families/verify-rejected.test.ts`

---

#### US-FAM-012: Staff user rejects a family

**As an** `ADMIN` or `BRANCH_MANAGER` user
**I want** to reject a family with a reason
**So that** the reason is recorded and the family cannot be verified

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `BRANCH_MANAGER` user and a family whose `status = PENDING`, when the user submits `PATCH /families/{familyId}/reject` with a valid `rejectionReason` (5 to 1000 characters), then the response is `200` with the family record, `status = REJECTED`, `verified_by_id` set to the acting user's id, and `verified_at` set to the current timestamp.
- AC2: Given a successful rejection, when the response is returned, then an audit row with `action = REJECT` and `entityType = FAMILY` is written in the same transaction, with `oldValues` containing `{ status: "PENDING" }` and `newValues` containing `{ status: "REJECTED" }`.
- AC3: Given a family whose `status = VERIFIED`, when the user submits `PATCH /families/{familyId}/reject`, then the response is `400` with the message `Verified family cannot be rejected`.
- AC4: Given a `rejectionReason` shorter than 5 characters or longer than 1000 characters, when the request is validated, then the response is `400` with a validation error on the `rejectionReason` field.
- AC5: Given a `BRANCH_MANAGER` whose `branchId` does not match the family's `branchId`, when the user submits `PATCH /families/{familyId}/reject`, then the response is `403` with the message `Forbidden`.
- AC6: Given a `FIELD_RESEARCHER` or any other non-`ADMIN`, non-`BRANCH_MANAGER` user, when the user submits `PATCH /families/{familyId}/reject`, then the response is `403`.
- AC7: Given a `{familyId}` that does not correspond to any family, when the request is processed, then the response is `404` with the message `Family not found`.

**Traceability:** FR-FAM-028, FR-FAM-029  
**Endpoints:** `PATCH /families/{familyId}/reject`  
**Tests:** `tests/modules/family/families/reject.test.ts`

---

#### US-FAM-013: Admin soft-deletes a family

**As an** `ADMIN` user
**I want** to soft-delete a family
**So that** the record is retained for audit but excluded from active lists

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and an existing family id, when the user submits `DELETE /families/{familyId}`, then the response is `200` with the family record and `deletedAt` set to the current timestamp.
- AC2: Given a successful soft delete, when the response is returned, then an audit row with `action = DELETE` and `entityType = FAMILY` is written in the same transaction, with `oldValues` containing the previous `deletedAt` and `newValues` containing the new `deletedAt`.
- AC3: Given a soft-deleted family, when the `ADMIN` user submits `GET /families/{familyId}`, then the response is `404` with the message `Family not found`.
- AC4: Given a soft-deleted family, when any `ADMIN` user submits `GET /families`, then the soft-deleted family does not appear in `data`.
- AC5: Given a `{familyId}` that does not correspond to any family, when the request is processed, then the response is `404` with the message `Family not found`.
- AC6: Given a non-`ADMIN` authenticated staff user, when the user submits `DELETE /families/{familyId}`, then the response is `403`.

**Traceability:** FR-FAM-030  
**Endpoints:** `DELETE /families/{familyId}`  
**Tests:** `tests/modules/family/families/soft-delete.test.ts`

---

### Family members (`/families/{familyId}/members`)

#### US-FAM-014: Staff user creates a family member

**As an** `ADMIN`, `BRANCH_MANAGER`, or `FIELD_RESEARCHER` user
**I want** to add a member to a family
**So that** the family composition is recorded

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN`, `BRANCH_MANAGER`, or `FIELD_RESEARCHER` user and a valid payload for a member, when the user submits `POST /families/{familyId}/members`, then the response is `201` with the created member.
- AC2: Given a successful creation, when the response is returned, then an audit row with `action = CREATE`, `entityType = FAMILY_MEMBER`, and `newValues` containing the created member is written in the same transaction.
- AC3: Given a `nationalId` that already exists on any family member, when the request is processed, then the response is `409` with the message `National ID already exists`.
- AC4: Given a family that already has a `HEAD` member and a payload whose `relationship` is `HEAD`, when the request is processed, then the response is `400` with the message `A family must have exactly one head after the requested changes`.
- AC5: Given a family that has no `HEAD` member and a payload whose `relationship` is not `HEAD`, when the request is processed, then the response is `400` with the message `A family must have exactly one head after the requested changes`.
- AC6: Given a payload with `hasDisability = true` and no `disabilityType`, when the request is validated, then the response is `400` with a validation error on the `disabilityType` field.
- AC7: Given a payload with `hasDisability = false` and a non-empty `disabilityType`, when the request is validated, then the response is `400` with a validation error on the `disabilityType` field.
- AC8: Given a payload with `hasChronicDisease = true` and no `diseaseName`, when the request is validated, then the response is `400` with a validation error on the `diseaseName` field.
- AC9: Given a payload with `hasChronicDisease = false` and a non-empty `diseaseName`, when the request is validated, then the response is `400` with a validation error on the `diseaseName` field.
- AC10: Given a payload with `educationLevel` in `{DIPLOMA, BACHELOR, MASTER, PHD}` and no `educationMajor`, when the request is validated, then the response is `400` with a validation error on the `educationMajor` field.
- AC11: Given a payload with `educationLevel` not in that set and a non-empty `educationMajor`, when the request is validated, then the response is `400` with a validation error on the `educationMajor` field.
- AC12: Given a `nationalId` that is not exactly 9 digits, when the request is validated, then the response is `400` with a validation error on the `nationalId` field.
- AC13: Given a `birthDate` in the future, when the request is validated, then the response is `400` with a validation error on the `birthDate` field.
- AC14: Given a `BRANCH_MANAGER` whose `branchId` does not match the family's `branchId`, when the user submits the request, then the response is `403` with the message `Forbidden`.
- AC15: Given a `FIELD_RESEARCHER` and a family whose `status` is not `PENDING`, when the user submits the request, then the response is `400` with the message `Field researchers can only edit pending families`.
- AC16: Given a non-`ADMIN`, non-`BRANCH_MANAGER`, non-`FIELD_RESEARCHER` authenticated staff user, when the user submits the request, then the response is `403`.

**Traceability:** FR-FAM-031, FR-FAM-032, FR-FAM-033, FR-FAM-034, FR-FAM-035, FR-FAM-036  
**Endpoints:** `POST /families/{familyId}/members`  
**Tests:** `tests/modules/family/family-members/create.test.ts`

##### Scenario S-FAM-008: Adding a second HEAD is refused

**Given** an authenticated `ADMIN` user  
**And** a family that already has one member with `relationship = HEAD`  
**When** the user submits `POST /families/{familyId}/members` with `relationship = HEAD` and an otherwise valid payload  
**Then** the response is `400` with the message `A family must have exactly one head after the requested changes`  
**And** no member is created  
**And** no audit row is written

**Traceability:** FR-FAM-033  
**Tests:** `tests/modules/family/family-members/create-second-head.test.ts`

---

#### US-FAM-015: Staff user or family principal lists family members

**As an** `ADMIN`, `BRANCH_MANAGER`, `FIELD_RESEARCHER`, or family principal
**I want** to list the members of a family
**So that** I can review the family composition

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and an existing family id, when the user submits `GET /families/{familyId}/members`, then the response is `200` with `data` containing up to 20 members and `meta` containing `{ page: 1, limit: 20, total, totalPages }`.
- AC2: Given a `BRANCH_MANAGER` whose `branchId` does not match the family's `branchId`, when the user submits `GET /families/{familyId}/members`, then the response is `403` with the message `Forbidden`.
- AC3: Given a family principal whose `id` matches the path `familyId`, when the client submits `GET /families/{familyId}/members`, then the response is `200` with the family's members.
- AC4: Given a family principal whose `id` does not match the path `familyId`, when the client submits `GET /families/{familyId}/members`, then the response is `403` with the message `Forbidden`.
- AC5: Given a `page` and `limit` in the query, when the user submits `GET /families/{familyId}/members?page=2&limit=10`, then `data` contains the second page of up to 10 members and `meta.page` is `2`.
- AC6: Given a `limit` greater than 100, when the request is validated, then the response is `400` with a validation error on the `limit` field.
- AC7: Given a family principal with `must_change_password = true`, when the client submits the request, then the response is `403` (the `require-family-password-changed` middleware blocks the request before authorization runs).

**Traceability:** FR-FAM-037, FR-FAM-038
**Endpoints:** `GET /families/{familyId}/members`
**Tests:** `tests/modules/family/family-members/list.test.ts`

---

#### US-FAM-016 — Staff user or family principal reads a single family member

**As an** `ADMIN`, `BRANCH_MANAGER`, `FIELD_RESEARCHER`, or family principal
**I want** to read a single family member
**So that** I can view that member's details

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and an existing family id and member id, when the user submits `GET /families/{familyId}/members/{memberId}`, then the response is `200` with the member record.
- AC2: Given a `{memberId}` that does not correspond to a member of `{familyId}`, when the request is processed, then the response is `404` with the message `Family member not found`.
- AC3: Given a `BRANCH_MANAGER` whose `branchId` does not match the family's `branchId`, when the user submits `GET /families/{familyId}/members/{memberId}`, then the response is `403` with the message `Forbidden`.
- AC4: Given a family principal whose `id` does not match the path `familyId`, when the client submits the request, then the response is `403` with the message `Forbidden`.
- AC5: Given a `{familyId}` or `{memberId}` that is not a positive integer string, when the request is validated, then the response is `400` with a validation error on the offending parameter.

**Traceability:** FR-FAM-039  
**Endpoints:** `GET /families/{familyId}/members/{memberId}`  
**Tests:** `tests/modules/family/family-members/get.test.ts`

---

#### US-FAM-017: Staff user updates a family member

**As an** `ADMIN`, `BRANCH_MANAGER`, or `FIELD_RESEARCHER` user
**I want** to update a family member's data
**So that** the member's record stays accurate

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN`, `BRANCH_MANAGER`, or `FIELD_RESEARCHER` user and a valid payload with at least one field, when the user submits `PATCH /families/{familyId}/members/{memberId}`, then the response is `200` with the updated member.
- AC2: Given a successful update, when the response is returned, then an audit row with `action = UPDATE`, `entityType = FAMILY_MEMBER`, `oldValues` containing the previous member, and `newValues` containing the updated member is written in the same transaction.
- AC3: Given a `nationalId` that already exists on a different family member, when the request is processed, then the response is `409` with the message `National ID already exists`.
- AC4: Given an update that changes `relationship` to `HEAD` while another member is already `HEAD`, when the request is processed, then the response is `400` with the message `A family must have exactly one head after the requested changes`.
- AC5: Given an update that changes `relationship` away from `HEAD` for the only `HEAD` member, when the request is processed, then the response is `400` with the message `A family must have exactly one head after the requested changes`.
- AC6: Given a `{memberId}` that does not correspond to a member of `{familyId}`, when the request is processed, then the response is `404` with the message `Family member not found`.
- AC7: Given a `BRANCH_MANAGER` whose `branchId` does not match the family's `branchId`, when the user submits the request, then the response is `403` with the message `Forbidden`.
- AC8: Given a `FIELD_RESEARCHER` and a family whose `status` is not `PENDING`, when the user submits the request, then the response is `400` with the message `Field researchers can only edit pending families`.
- AC9: Given a payload that fails validation on any field, when the request is validated, then the response is `400` with a validation error on the offending field.

**Traceability:** FR-FAM-040, FR-FAM-041, FR-FAM-042  
**Endpoints:** `PATCH /families/{familyId}/members/{memberId}`  
**Tests:** `tests/modules/family/family-members/update.test.ts`

---

#### US-FAM-018: Staff user deletes a family member

**As an** `ADMIN`, `BRANCH_MANAGER`, or `FIELD_RESEARCHER` user
**I want** to delete a family member
**So that** the family composition reflects the current household

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN`, `BRANCH_MANAGER`, or `FIELD_RESEARCHER` user and an existing member id, when the user submits `DELETE /families/{familyId}/members/{memberId}`, then the response is `200` with the deleted member record.
- AC2: Given a successful deletion, when the response is returned, then an audit row with `action = DELETE`, `entityType = FAMILY_MEMBER`, `oldValues` containing the deleted member, and `newValues` containing a summary message is written in the same transaction.
- AC3: Given a deletion that would leave the family with no `HEAD` member, when the request is processed, then the response is `400` with the message `A family must have exactly one head after the requested changes`.
- AC4: Given a `{memberId}` that does not correspond to a member of `{familyId}`, when the request is processed, then the response is `404` with the message `Family member not found`.
- AC5: Given a `BRANCH_MANAGER` whose `branchId` does not match the family's `branchId`, when the user submits the request, then the response is `403` with the message `Forbidden`.
- AC6: Given a `FIELD_RESEARCHER` and a family whose `status` is not `PENDING`, when the user submits the request, then the response is `400` with the message `Field researchers can only edit pending families`.

**Traceability:** FR-FAM-043  
**Endpoints:** `DELETE /families/{familyId}/members/{memberId}`  
**Tests:** `tests/modules/family/family-members/delete.test.ts`

##### Scenario S-FAM-009: Deleting the only HEAD member is refused

**Given** an authenticated `ADMIN` user  
**And** a family that has exactly one member with `relationship = HEAD`  
**When** the user submits `DELETE /families/{familyId}/members/{memberId}` for that HEAD member  
**Then** the response is `400` with the message `A family must have exactly one head after the requested changes`  
**And** the member is not deleted  
**And** no audit row is written

**Traceability:** FR-FAM-043  
**Tests:** `tests/modules/family/family-members/delete-only-head.test.ts`

---

### Family assessments (`/families/{familyId}/assessment`)

#### US-FAM-019: Staff user creates a family assessment

**As an** `ADMIN`, `BRANCH_MANAGER`, or `FIELD_RESEARCHER` user
**I want** to record an assessment for a family
**So that** the family's socio-economic situation is on file

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN`, `BRANCH_MANAGER`, or `FIELD_RESEARCHER` user and a family with no existing assessment, when the user submits `POST /families/{familyId}/assessment` with a valid payload (`monthlyFamilyIncome`, `rentCost`, `housingType`, `isDisplaced`, `isRegisteredInCamp`, `hasElectricity`, `hasInternet`, optional `notes`), then the response is `201` with the created assessment.
- AC2: Given a successful creation, when the response is returned, then `assessed_by_id` is set to the acting user's id and an audit row with `action = CREATE` and `entityType = FAMILY` is written in the same transaction.
- AC3: Given a family that already has an assessment, when the user submits `POST /families/{familyId}/assessment`, then the response is `409` with the message `Family assessment already exists`.
- AC4: Given a `monthlyFamilyIncome` that is negative, when the request is validated, then the response is `400` with a validation error on the `monthlyFamilyIncome` field.
- AC5: Given a `rentCost` that is negative, when the request is validated, then the response is `400` with a validation error on the `rentCost` field.
- AC6: Given a `notes` field longer than 1000 characters, when the request is validated, then the response is `400` with a validation error on the `notes` field.
- AC7: Given a `housingType` that is not one of the `HousingType` enum values, when the request is validated, then the response is `400` with a validation error on the `housingType` field.
- AC8: Given a `BRANCH_MANAGER` whose `branchId` does not match the family's `branchId`, when the user submits the request, then the response is `403` with the message `Forbidden`.
- AC9: Given a `FIELD_RESEARCHER` and a family whose `status` is not `PENDING`, when the user submits the request, then the response is `400` with the message `Field researchers can only edit pending families`.
- AC10: Given a non-`ADMIN`, non-`BRANCH_MANAGER`, non-`FIELD_RESEARCHER` authenticated staff user, when the user submits the request, then the response is `403`.

**Traceability:** FR-FAM-044, FR-FAM-045  
**Endpoints:** `POST /families/{familyId}/assessment`  
**Tests:** `tests/modules/family/family-assessments/create.test.ts`

##### Scenario S-FAM-010: Creating a second assessment for the same family is refused

**Given** an authenticated `ADMIN` user  
**And** a family that already has one assessment  
**When** the user submits `POST /families/{familyId}/assessment` with a valid payload  
**Then** the response is `409` with the message `Family assessment already exists`  
**And** no assessment is created  
**And** no audit row is written

**Traceability:** FR-FAM-045  
**Tests:** `tests/modules/family/family-assessments/create-duplicate.test.ts`

---

#### US-FAM-020: Staff user or family principal reads a family assessment

**As an** `ADMIN`, `BRANCH_MANAGER` or `FIELD_RESEARCHER`
**I want** to read a family assessment
**So that** I can view the family's socio-economic data

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and a family with an assessment, when the user submits `GET /families/{familyId}/assessment`, then the response is `200` with the assessment.
- AC2: Given a family with no assessment, when the user submits `GET /families/{familyId}/assessment`, then the response is `404` with the message `Family assessment not found`.
- AC3: Given a `BRANCH_MANAGER` whose `branchId` does not match the family's `branchId`, when the user submits the request, then the response is `403` with the message `Forbidden`.

**Traceability:** FR-FAM-046  
**Endpoints:** `GET /families/{familyId}/assessment`  
**Tests:** `tests/modules/family/family-assessments/get.test.ts`

---

#### US-FAM-021: Staff user updates a family assessment

**As an** `ADMIN`, `BRANCH_MANAGER`, or `FIELD_RESEARCHER` user
**I want** to update a family assessment
**So that** the assessment reflects the family's current situation

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN`, `BRANCH_MANAGER`, or `FIELD_RESEARCHER` user and a family with an existing assessment, when the user submits `PATCH /families/{familyId}/assessment` with at least one field, then the response is `200` with the updated assessment.
- AC2: Given a successful update, when the response is returned, then `assessed_by_id` is set to the acting user's id and an audit row with `action = UPDATE` and `entityType = FAMILY` is written in the same transaction, with `oldValues` containing the previous assessment and `newValues` containing the updated assessment.
- AC3: Given a family with no assessment, when the user submits `PATCH /families/{familyId}/assessment`, then the response is `404` with the message `Family assessment not found`.
- AC4: Given a payload that fails validation on any field, when the request is validated, then the response is `400` with a validation error on the offending field.
- AC5: Given a `BRANCH_MANAGER` whose `branchId` does not match the family's `branchId`, when the user submits the request, then the response is `403` with the message `Forbidden`.
- AC6: Given a `FIELD_RESEARCHER` and a family whose `status` is not `PENDING`, when the user submits the request, then the response is `400` with the message `Field researchers can only edit pending families`.
- AC7: Given a non-`ADMIN`, non-`BRANCH_MANAGER`, non-`FIELD_RESEARCHER` authenticated staff user, when the user submits the request, then the response is `403`.

**Traceability:** FR-FAM-047  
**Endpoints:** `PATCH /families/{familyId}/assessment`  
**Tests:** `tests/modules/family/family-assessments/update.test.ts`

---

### Family requests (`/family-requests`)

#### US-FAM-022: Family principal submits an update request

**As a** family principal
**I want** to submit an update request containing the changes I want to make
**So that** the branch can review and apply the changes

**Acceptance criteria**

- AC1: Given an authenticated family principal with a family record and a valid payload (`title`, optional `family`, optional `assessment`, optional `membersToCreate`, optional `membersToUpdate`, optional `membersToDelete`, optional `justification`), when the client submits `POST /family-requests`, then the response is `201` with the created request whose `status = PENDING`, `beforeData` contains a snapshot of the family before the requested changes, and `afterData` contains the projected state after the requested changes.
- AC2: Given a successful creation, when the response is returned, then an audit row with `action = CREATE` and `entityType = FAMILY_REQUEST` is written in the same transaction.
- AC3: Given a family that already has a pending request, when the client submits `POST /family-requests`, then the response is `409` with the message `A pending update request already exists for this family`.
- AC4: Given a payload with a `family.primaryPhone` that already exists on another family, when the request is processed, then the response is `409` with the message `Family with this primary phone already exists` and no request is created.
- AC5: Given a payload with a `family.emergencyPhone` that already exists on another family, when the request is processed, then the response is `409` with the message `Family with this emergency phone already exists` and no request is created.
- AC6: Given a payload that adds a second `HEAD` member or removes the only `HEAD` member, when the request is processed, then the response is `400` with the message `A family must have exactly one head after the requested changes`.
- AC7: Given a payload that requests a `membersToUpdate` or `membersToDelete` id that does not belong to the family, when the request is processed, then the response is `400` with the message `Requested member change does not belong to this family`.
- AC8: Given a payload that updates and deletes the same member id in one request, when the request is processed, then the response is `400` with the message `A family member can only be changed once per request`.
- AC9: Given a payload with duplicate `nationalId` values across the resulting member set, when the request is processed, then the response is `400` with the message `National IDs must be unique`.
- AC10: Given a payload whose `title` is shorter than 3 characters or longer than 200 characters, when the request is validated, then the response is `400` with a validation error on the `title` field.
- AC11: Given a payload whose `justification` is longer than 1000 characters, when the request is validated, then the response is `400` with a validation error on the `justification` field.
- AC12: Given an authenticated staff user, when the user submits `POST /family-requests`, then the response is `403` (the route is family-principal only).
- AC13: Given a family principal with `must_change_password = true`, when the client submits the request, then the response is `403` (the `require-family-password-changed` middleware blocks the request before authorization runs).

**Traceability:** FR-FAM-048, FR-FAM-049, FR-FAM-050  
**Endpoints:** `POST /family-requests`  
**Tests:** `tests/modules/family/family-requests/create.test.ts`

##### Scenario S-FAM-011: Request creation rejects a duplicate pending request

**Given** an authenticated family principal whose family has a pending request
**When** the client submits `POST /family-requests` with an otherwise valid payload
**Then** the response is `409` with the message `A pending update request already exists for this family`
**And** no new request is created
**And** no audit row is written

**Traceability:** FR-FAM-050  
**Tests:** `tests/modules/family/family-requests/create-duplicate-pending.test.ts`

##### Scenario S-FAM-012: Request creation validates member changes against the resulting state

**Given** an authenticated family principal whose family has exactly one `HEAD` member with id `M1`
**When** the client submits `POST /family-requests` with `membersToDelete = [M1]` and no `membersToCreate`
**Then** the response is `400` with the message `A family must have exactly one head after the requested changes`
**And** no request is created
**And** the family's members are unchanged

**Traceability:** FR-FAM-049  
**Tests:** `tests/modules/family/family-requests/create-member-validation.test.ts`

---

#### US-FAM-023: Family principal lists their own requests

**As a** family principal
**I want** to list my own update requests
**So that** I can track their status

**Acceptance criteria**

- AC1: Given an authenticated family principal, when the client submits `GET /family-requests/my`, then the response is `200` with `data` containing up to 20 of the family's own requests and `meta` containing `{ page: 1, limit: 20, total, totalPages }`.
- AC2: Given a `page` and `limit` in the query, when the client submits `GET /family-requests/my?page=2&limit=10`, then `data` contains the second page of up to 10 requests and `meta.page` is `2`.
- AC3: Given a `limit` greater than 100, when the request is validated, then the response is `400` with a validation error on the `limit` field.
- AC4: Given an authenticated staff user, when the user submits `GET /family-requests/my`, then the response is `403` (the route is family-principal only).
- AC5: Given a family principal with `must_change_password = true`, when the client submits the request, then the response is `403` (the `require-family-password-changed` middleware blocks the request before authorization runs).

**Traceability:** FR-FAM-051  
**Endpoints:** `GET /family-requests/my`  
**Tests:** `tests/modules/family/family-requests/my.test.ts`

---

#### US-FAM-024: Staff user lists pending requests

**As an** `ADMIN` or `BRANCH_MANAGER` user
**I want** to list pending family requests
**So that** I can review them

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user, when the user submits `GET /family-requests/pending`, then the response is `200` with `data` containing up to 20 pending requests and `meta` containing `{ page: 1, limit: 20, total, totalPages }`.
- AC2: Given an authenticated `BRANCH_MANAGER` whose `branchId` is `B1`, when the user submits `GET /family-requests/pending`, then `data` contains only pending requests for families in branch `B1`.
- AC3: Given a `BRANCH_MANAGER` whose `branchId` is `NULL`, when the user submits `GET /family-requests/pending`, then the response is `403` with the message `Forbidden`.
- AC4: Given a `page` and `limit` in the query, when the user submits `GET /family-requests/pending?page=2&limit=10`, then `data` contains the second page of up to 10 requests and `meta.page` is `2`.
- AC5: Given a `limit` greater than 100, when the request is validated, then the response is `400` with a validation error on the `limit` field.
- AC6: Given a non-`ADMIN`, non-`BRANCH_MANAGER` authenticated staff user, when the user submits `GET /family-requests/pending`, then the response is `403`.
- AC7: Given a family principal, when the client submits `GET /family-requests/pending`, then the response is `403`.

**Traceability:** FR-FAM-052  
**Endpoints:** `GET /family-requests/pending`  
**Tests:** `tests/modules/family/family-requests/pending.test.ts`

---

#### US-FAM-025: Staff user or family principal reads a single request

**As an** `ADMIN`, `BRANCH_MANAGER`, or family principal
**I want** to read a single family request
**So that** I can review the requested changes in detail

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` user and an existing request id, when the user submits `GET /family-requests/{requestId}`, then the response is `200` with the request record.
- AC2: Given an authenticated `BRANCH_MANAGER` whose `branchId` matches the family's `branchId`, when the user submits `GET /family-requests/{requestId}`, then the response is `200` with the request record.
- AC3: Given a `BRANCH_MANAGER` whose `branchId` does not match the family's `branchId`, when the user submits `GET /family-requests/{requestId}`, then the response is `403` with the message `Forbidden`.
- AC4: Given a family principal whose `id` matches the request's `familyId`, when the client submits `GET /family-requests/{requestId}`, then the response is `200` with the request record.
- AC5: Given a family principal whose `id` does not match the request's `familyId`, when the client submits `GET /family-requests/{requestId}`, then the response is `403` with the message `Forbidden`.
- AC6: Given a `{requestId}` that does not correspond to any request, when the request is processed, then the response is `404` with the message `Family request not found`.
- AC7: Given a family principal with `must_change_password = true`, when the client submits the request, then the response is `403` (the `require-family-password-changed` middleware blocks the request before authorization runs).

**Traceability:** FR-FAM-053  
**Endpoints:** `GET /family-requests/{requestId}`  
**Tests:** `tests/modules/family/family-requests/get.test.ts`

---

#### US-FAM-026: Family principal cancels their own pending request

**As a** family principal
**I want** to cancel my own pending request
**So that** I can withdraw it before it is reviewed

**Acceptance criteria**

- AC1: Given an authenticated family principal and a pending request owned by the caller's family, when the client submits `PATCH /family-requests/{requestId}/cancel` with an optional `reason`, then the response is `200` with the cancelled request whose `status = CANCELLED` and `cancellation_reason` set when a reason was provided.
- AC2: Given a successful cancellation, when the response is returned, then an audit row with `action = CANCEL` and `entityType = FAMILY_REQUEST` is written in the same transaction, with `oldValues` containing `{ status: "PENDING" }` and `newValues` containing `{ status: "CANCELLED" }`.
- AC3: Given a request whose `status` is not `PENDING` (for example `APPROVED`, `REJECTED`, or already `CANCELLED`), when the client submits `PATCH /family-requests/{requestId}/cancel`, then the response is `400` with the message `Only pending requests can be cancelled`.
- AC4: Given a request that belongs to a different family, when the client submits `PATCH /family-requests/{requestId}/cancel`, then the response is `403` with the message `Forbidden`.
- AC5: Given a `reason` longer than 1000 characters, when the request is validated, then the response is `400` with a validation error on the `reason` field.
- AC6: Given an authenticated staff user, when the user submits `PATCH /family-requests/{requestId}/cancel`, then the response is `403` (the route is family-principal only).
- AC7: Given a `{requestId}` that does not correspond to any request, when the request is processed, then the response is `404` with the message `Family request not found`.
- AC8: Given a family principal with `must_change_password = true`, when the client submits the request, then the response is `403` (the `require-family-password-changed` middleware blocks the request before authorization runs).

**Traceability:** FR-FAM-054  
**Endpoints:** `PATCH /family-requests/{requestId}/cancel`  
**Tests:** `tests/modules/family/family-requests/cancel.test.ts`

##### Scenario S-FAM-013: Cancelling an already-approved request is refused

**Given** an authenticated family principal
**And** a request owned by the caller's family whose `status` is `APPROVED`
**When** the client submits `PATCH /family-requests/{requestId}/cancel`
**Then** the response is `400` with the message `Only pending requests can be cancelled`
**And** the request's `status` remains `APPROVED`
**And** no audit row is written

**Traceability:** FR-FAM-054  
**Tests:** `tests/modules/family/family-requests/cancel-non-pending.test.ts`

---

#### US-FAM-027: Staff user approves a pending request

**As an** `ADMIN` or `BRANCH_MANAGER` user
**I want** to approve a pending family request
**So that** the requested changes are applied to the family record

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `BRANCH_MANAGER` user and a pending request, when the user submits `PATCH /family-requests/{requestId}/approve` with an optional `reviewNotes`, then the response is `200` with the approved request whose `status = APPROVED`, `reviewed_by_id` set to the acting user's id, and `reviewed_at` set to the current timestamp.
- AC2: Given a successful approval, when the response is returned, then the family record has been updated in the same transaction so that its fields, addresses, assessment, and members reflect the request's `afterData`.
- AC3: Given a successful approval, when the response is returned, then an audit row with `action = APPROVE` and `entityType = FAMILY_REQUEST` is written in the same transaction, with `oldValues` containing `{ status: "PENDING" }` and `newValues` containing `{ status: "APPROVED" }`.
- AC4: Given a request whose `status` is not `PENDING`, when the user submits the request, then the response is `400` with the message `Only pending requests can be approved`.
- AC5: Given a request whose `family` no longer exists, when the user submits the request, then the response is `404` with the message `Family no longer exists`.
- AC6: Given a request whose `afterData` deletes the only `HEAD` member, when the user submits the request, then the response is `400` with the message `Family head cannot be deleted`.
- AC7: Given a request whose `afterData` creates or updates a member with a `nationalId` that conflicts with another member, when the user submits the request, then the response is `409` with the message `National ID already exists`.
- AC8: Given a request whose `afterData` sets a `primaryPhone` or `emergencyPhone` that now belongs to another family, when the user submits the request, then the response is `409` with the corresponding message and no changes are applied.
- AC9: Given a `BRANCH_MANAGER` whose `branchId` does not match the family's `branchId`, when the user submits the request, then the response is `403` with the message `Forbidden`.
- AC10: Given a request whose `afterData` sets `branchId` to a branch that no longer exists, when the user submits the request, then the response is `404` with the message `Update request branch no longer exists`.
- AC11: Given a request whose `afterData` sets `branchId` to a branch that is not the acting `BRANCH_MANAGER`'s branch, when the user submits the request, then the response is `403` with the message `Forbidden`.
- AC12: Given a `reviewNotes` longer than 1000 characters, when the request is validated, then the response is `400` with a validation error on the `reviewNotes` field.
- AC13: Given a `{requestId}` that does not correspond to any request, when the request is processed, then the response is `404` with the message `Family request not found`.
- AC14: Given a non-`ADMIN`, non-`BRANCH_MANAGER` authenticated staff user, when the user submits the request, then the response is `403`.
- AC15: Given a family principal, when the client submits the request, then the response is `403`.

**Traceability:** FR-FAM-055, FR-FAM-056, FR-FAM-057, FR-FAM-058, FR-FAM-059, FR-FAM-060  
**Endpoints:** `PATCH /family-requests/{requestId}/approve`  
**Tests:** `tests/modules/family/family-requests/approve.test.ts`

##### Scenario S-FAM-014: Approval re-validates the request against the current family state

**Given** an authenticated `ADMIN` user  
**And** a pending request whose `afterData` sets `primaryPhone` to `0599000000`  
**And** since the request was created, another family has been created with `primaryPhone = 0599000000`  
**When** the user submits `PATCH /family-requests/{requestId}/approve`  
**Then** the response is `409` with the message `Family with this primary phone already exists`  
**And** the request remains `PENDING`  
**And** no changes are applied to the family  
**And** no audit row is written

**Traceability:** FR-FAM-058  
**Tests:** `tests/modules/family/family-requests/approve-revalidation.test.ts`

##### Scenario S-FAM-015: Approval applies family, addresses, assessment, and members in a single transaction

**Given** an authenticated `ADMIN` user  
**And** a pending request whose `afterData` changes `primaryPhone`, replaces both addresses, updates the assessment, creates one member, updates one member, and deletes one member  
**When** the user submits `PATCH /family-requests/{requestId}/approve`  
**Then** the response is `200`  
**And** in a single database transaction the family, both addresses, the assessment, and all three member operations are applied  
**And** the request's `status` becomes `APPROVED`
**And** an audit row with `action = APPROVE` and `entityType = FAMILY_REQUEST` is written in the same transaction

**Traceability:** FR-FAM-055, FR-FAM-057  
**Tests:** `tests/modules/family/family-requests/approve-transaction.test.ts`

---

#### US-FAM-028: Staff user rejects a pending request

**As an** `ADMIN` or `BRANCH_MANAGER` user
**I want** to reject a pending family request
**So that** the requester is informed and the family record stays unchanged

**Acceptance criteria**

- AC1: Given an authenticated `ADMIN` or `BRANCH_MANAGER` user and a pending request, when the user submits `PATCH /family-requests/{requestId}/reject` with a valid `rejectionReason` (5 to 1000 characters), then the response is `200` with the rejected request whose `status = REJECTED`, `reviewed_by_id` set to the acting user's id, `reviewed_at` set to the current timestamp, and `rejection_reason` set to the supplied reason.
- AC2: Given a successful rejection, when the response is returned, then the family record is unchanged.
- AC3: Given a successful rejection, when the response is returned, then an audit row with `action = REJECT` and `entityType = FAMILY_REQUEST` is written in the same transaction, with `oldValues` containing `{ status: "PENDING" }` and `newValues` containing `{ status: "REJECTED" }`.
- AC4: Given a request whose `status` is not `PENDING`, when the user submits the request, then the response is `400` with the message `Request is no longer pending`.
- AC5: Given a `rejectionReason` shorter than 5 characters or longer than 1000 characters, when the request is validated, then the response is `400` with a validation error on the `rejectionReason` field.
- AC6: Given a `BRANCH_MANAGER` whose `branchId` does not match the family's `branchId`, when the user submits the request, then the response is `403` with the message `Forbidden`.
- AC7: Given a `{requestId}` that does not correspond to any request, when the request is processed, then the response is `404` with the message `Family request not found`.
- AC8: Given a non-`ADMIN`, non-`BRANCH_MANAGER` authenticated staff user, when the user submits the request, then the response is `403`.
- AC9: Given a family principal, when the client submits the request, then the response is `403`.

**Traceability:** FR-FAM-061  
**Endpoints:** `PATCH /family-requests/{requestId}/reject`  
**Tests:** `tests/modules/family/family-requests/reject.test.ts`

---

## 3.2.2 Scenarios for complex flows (Given/When/Then)

The scenarios below are referenced from the stories above. They are reproduced here as a consolidated list for reviewers who want to see them in one place. Each scenario's full text is under its parent story.

| Scenario | Parent story | Summary |
|---|---|---|
| S-FAM-001 | US-FAM-001 | Failed family login writes an audit row without a family context |
| S-FAM-002 | US-FAM-002 | Reuse of a rotated family refresh token is rejected |
| S-FAM-003 | US-FAM-007 | Family creation sets initial state and returns the temporary password once |
| S-FAM-004 | US-FAM-007 | Branch manager tries to create a family in another branch |
| S-FAM-005 | US-FAM-009 | Family principal accesses another family's record |
| S-FAM-006 | US-FAM-010 | Field researcher edits a verified family |
| S-FAM-007 | US-FAM-011 | Verify a rejected family is refused |
| S-FAM-008 | US-FAM-014 | Adding a second HEAD is refused |
| S-FAM-009 | US-FAM-018 | Deleting the only HEAD member is refused |
| S-FAM-010 | US-FAM-019 | Creating a second assessment for the same family is refused |
| S-FAM-011 | US-FAM-022 | Request creation rejects a duplicate pending request |
| S-FAM-012 | US-FAM-022 | Request creation validates member changes against the resulting state |
| S-FAM-013 | US-FAM-026 | Cancelling an already-approved request is refused |
| S-FAM-014 | US-FAM-027 | Approval re-validates the request against the current family state |
| S-FAM-015 | US-FAM-027 | Approval applies family, addresses, assessment, and members in a single transaction |

---

## 3.2.3 Traceability Table (FR-ID ↔ story ↔ endpoint ↔ test)

| FR-ID | Story | Endpoints | Tests |
|---|---|---|---|
| FR-FAM-001 | US-FAM-001 | `POST /families/login` | `tests/modules/family/family-auth/login.test.ts` |
| FR-FAM-002 | US-FAM-001 | `POST /families/login` | `tests/modules/family/family-auth/login.test.ts` |
| FR-FAM-003 | US-FAM-001 | `POST /families/login` | `tests/modules/family/family-auth/login.test.ts`, `tests/modules/family/family-auth/login-failed-audit.test.ts` |
| FR-FAM-004 | US-FAM-001 | `POST /families/login` | `tests/modules/family/family-auth/login.test.ts` |
| FR-FAM-005 | US-FAM-002 | `POST /families/refresh` | `tests/modules/family/family-auth/refresh.test.ts` |
| FR-FAM-006 | US-FAM-002 | `POST /families/refresh` | `tests/modules/family/family-auth/refresh.test.ts`, `tests/modules/family/family-auth/refresh-reuse.test.ts` |
| FR-FAM-007 | US-FAM-003 | `POST /families/logout` | `tests/modules/family/family-auth/logout.test.ts` |
| FR-FAM-008 | US-FAM-004 | `GET /families/me` | `tests/modules/family/family-auth/me.test.ts` |
| FR-FAM-009 | US-FAM-005 | `PATCH /families/password` | `tests/modules/family/family-auth/change-password.test.ts` |
| FR-FAM-010 | US-FAM-005 | `PATCH /families/password` | `tests/modules/family/family-auth/change-password.test.ts` |
| FR-FAM-011 | US-FAM-006 | `POST /families/login`, `POST /families/refresh`, `POST /families/logout`, `GET /families/me`, `PATCH /families/password` | `tests/modules/family/family-auth/must-change-password-gate.test.ts` |
| FR-FAM-012 | US-FAM-007 | `POST /families` | `tests/modules/family/families/create.test.ts` |
| FR-FAM-013 | US-FAM-007 | `POST /families` | `tests/modules/family/families/create.test.ts`, `tests/modules/family/families/create-temporary-password.test.ts` |
| FR-FAM-014 | US-FAM-007 | `POST /families` | `tests/modules/family/families/create.test.ts` |
| FR-FAM-015 | US-FAM-007 | `POST /families` | `tests/modules/family/families/create.test.ts`, `tests/modules/family/families/create-branch-forbidden.test.ts` |
| FR-FAM-016 | US-FAM-008 | `GET /families` | `tests/modules/family/families/list.test.ts` |
| FR-FAM-017 | US-FAM-008 | `GET /families` | `tests/modules/family/families/list.test.ts` |
| FR-FAM-018 | US-FAM-008 | `GET /families` | `tests/modules/family/families/list.test.ts` |
| FR-FAM-019 | US-FAM-009 | `GET /families/{familyId}` | `tests/modules/family/families/get.test.ts` |
| FR-FAM-020 | US-FAM-009 | `GET /families/{familyId}` | `tests/modules/family/families/get.test.ts`, `tests/modules/family/families/get-self-forbidden.test.ts` |
| FR-FAM-021 | US-FAM-009 | `GET /families/{familyId}` | `tests/modules/family/families/get.test.ts` |
| FR-FAM-022 | US-FAM-010 | `PATCH /families/{familyId}` | `tests/modules/family/families/update.test.ts` |
| FR-FAM-023 | US-FAM-010 | `PATCH /families/{familyId}` | `tests/modules/family/families/update.test.ts` |
| FR-FAM-024 | US-FAM-010 | `PATCH /families/{familyId}` | `tests/modules/family/families/update.test.ts`, `tests/modules/family/families/update-field-researcher-non-pending.test.ts` |
| FR-FAM-025 | US-FAM-010 | `PATCH /families/{familyId}` | `tests/modules/family/families/update.test.ts` |
| FR-FAM-026 | US-FAM-011 | `PATCH /families/{familyId}/verify` | `tests/modules/family/families/verify.test.ts` |
| FR-FAM-027 | US-FAM-011 | `PATCH /families/{familyId}/verify` | `tests/modules/family/families/verify.test.ts`, `tests/modules/family/families/verify-rejected.test.ts` |
| FR-FAM-028 | US-FAM-012 | `PATCH /families/{familyId}/reject` | `tests/modules/family/families/reject.test.ts` |
| FR-FAM-029 | US-FAM-012 | `PATCH /families/{familyId}/reject` | `tests/modules/family/families/reject.test.ts` |
| FR-FAM-030 | US-FAM-013 | `DELETE /families/{familyId}` | `tests/modules/family/families/soft-delete.test.ts` |
| FR-FAM-031 | US-FAM-014 | `POST /families/{familyId}/members` | `tests/modules/family/family-members/create.test.ts` |
| FR-FAM-032 | US-FAM-014 | `POST /families/{familyId}/members` | `tests/modules/family/family-members/create.test.ts` |
| FR-FAM-033 | US-FAM-014 | `POST /families/{familyId}/members` | `tests/modules/family/family-members/create.test.ts`, `tests/modules/family/family-members/create-second-head.test.ts` |
| FR-FAM-034 | US-FAM-014 | `POST /families/{familyId}/members` | `tests/modules/family/family-members/create.test.ts` |
| FR-FAM-035 | US-FAM-014 | `POST /families/{familyId}/members` | `tests/modules/family/family-members/create.test.ts` |
| FR-FAM-036 | US-FAM-014 | `POST /families/{familyId}/members` | `tests/modules/family/family-members/create.test.ts` |
| FR-FAM-037 | US-FAM-015 | `GET /families/{familyId}/members` | `tests/modules/family/family-members/list.test.ts` |
| FR-FAM-038 | US-FAM-015 | `GET /families/{familyId}/members` | `tests/modules/family/family-members/list.test.ts` |
| FR-FAM-039 | US-FAM-016 | `GET /families/{familyId}/members/{memberId}` | `tests/modules/family/family-members/get.test.ts` |
| FR-FAM-040 | US-FAM-017 | `PATCH /families/{familyId}/members/{memberId}` | `tests/modules/family/family-members/update.test.ts` |
| FR-FAM-041 | US-FAM-017 | `PATCH /families/{familyId}/members/{memberId}` | `tests/modules/family/family-members/update.test.ts` |
| FR-FAM-042 | US-FAM-017 | `PATCH /families/{familyId}/members/{memberId}` | `tests/modules/family/family-members/update.test.ts` |
| FR-FAM-043 | US-FAM-018 | `DELETE /families/{familyId}/members/{memberId}` | `tests/modules/family/family-members/delete.test.ts`, `tests/modules/family/family-members/delete-only-head.test.ts` |
| FR-FAM-044 | US-FAM-019 | `POST /families/{familyId}/assessment` | `tests/modules/family/family-assessments/create.test.ts` |
| FR-FAM-045 | US-FAM-019 | `POST /families/{familyId}/assessment` | `tests/modules/family/family-assessments/create.test.ts`, `tests/modules/family/family-assessments/create-duplicate.test.ts` |
| FR-FAM-046 | US-FAM-020 | `GET /families/{familyId}/assessment` | `tests/modules/family/family-assessments/get.test.ts` |
| FR-FAM-047 | US-FAM-021 | `PATCH /families/{familyId}/assessment` | `tests/modules/family/family-assessments/update.test.ts` |
| FR-FAM-048 | US-FAM-022 | `POST /family-requests` | `tests/modules/family/family-requests/create.test.ts` |
| FR-FAM-049 | US-FAM-022 | `POST /family-requests` | `tests/modules/family/family-requests/create.test.ts`, `tests/modules/family/family-requests/create-member-validation.test.ts` |
| FR-FAM-050 | US-FAM-022 | `POST /family-requests` | `tests/modules/family/family-requests/create.test.ts`, `tests/modules/family/family-requests/create-duplicate-pending.test.ts` |
| FR-FAM-051 | US-FAM-023 | `GET /family-requests/my` | `tests/modules/family/family-requests/my.test.ts` |
| FR-FAM-052 | US-FAM-024 | `GET /family-requests/pending` | `tests/modules/family/family-requests/pending.test.ts` |
| FR-FAM-053 | US-FAM-025 | `GET /family-requests/{requestId}` | `tests/modules/family/family-requests/get.test.ts` |
| FR-FAM-054 | US-FAM-026 | `PATCH /family-requests/{requestId}/cancel` | `tests/modules/family/family-requests/cancel.test.ts`, `tests/modules/family/family-requests/cancel-non-pending.test.ts` |
| FR-FAM-055 | US-FAM-027 | `PATCH /family-requests/{requestId}/approve` | `tests/modules/family/family-requests/approve.test.ts`, `tests/modules/family/family-requests/approve-transaction.test.ts` |
| FR-FAM-056 | US-FAM-027 | `PATCH /family-requests/{requestId}/approve` | `tests/modules/family/family-requests/approve.test.ts` |
| FR-FAM-057 | US-FAM-027 | `PATCH /family-requests/{requestId}/approve` | `tests/modules/family/family-requests/approve.test.ts`, `tests/modules/family/family-requests/approve-transaction.test.ts` |
| FR-FAM-058 | US-FAM-027 | `PATCH /family-requests/{requestId}/approve` | `tests/modules/family/family-requests/approve.test.ts`, `tests/modules/family/family-requests/approve-revalidation.test.ts` |
| FR-FAM-059 | US-FAM-027 | `PATCH /family-requests/{requestId}/approve` | `tests/modules/family/family-requests/approve.test.ts` |
| FR-FAM-060 | US-FAM-027 | `PATCH /family-requests/{requestId}/approve` | `tests/modules/family/family-requests/approve.test.ts` |
| FR-FAM-061 | US-FAM-028 | `PATCH /family-requests/{requestId}/reject` | `tests/modules/family/family-requests/reject.test.ts` |

---

## 3.2.4 Functional Requirements (reference list)

The FRs referenced in the traceability table are listed here for convenience. The ID is the stable reference; the text is the requirement statement.

| FR-ID | Requirement |
|---|---|
| FR-FAM-001 | The system shall authenticate a family principal with a valid public id and password and return an access token and a refresh token. |
| FR-FAM-002 | The system shall store the family refresh token as a hash, never as the raw token, and shall write an audit row with `action = LOGIN` on successful authentication. |
| FR-FAM-003 | The system shall write an audit row with `action = LOGIN_FAILED` for a failed family login attempt. |
| FR-FAM-004 | The system shall validate the family login payload, rejecting an empty `publicId` or an empty `password`. |
| FR-FAM-005 | The system shall issue a new access token and rotate the family refresh token when a valid refresh token is presented. |
| FR-FAM-006 | The system shall reject a family refresh token that does not match the stored hash, is expired, is malformed, belongs to a non-family principal, or has a mismatched subject. |
| FR-FAM-007 | The system shall invalidate the stored family refresh token on logout and write an audit row with `action = LOGOUT`. |
| FR-FAM-008 | The system shall return the authenticated family principal's own profile without password or refresh-token fields. |
| FR-FAM-009 | The system shall allow a family principal to change their own password when the current password matches. |
| FR-FAM-010 | The system shall enforce the password policy on the new password for family password changes and shall write an audit row with `action = CHANGE_PASSWORD`. |
| FR-FAM-011 | The system shall block a family principal with `must_change_password = true` from protected family routes other than the auth endpoints and the change-password endpoint. |
| FR-FAM-012 | The system shall allow `ADMIN`, `BRANCH_MANAGER`, and `FIELD_RESEARCHER` to create a family record. |
| FR-FAM-013 | The system shall generate a temporary password on family creation, store its hash, return the temporary password once, set `must_change_password = true`, and generate a unique `publicId`. |
| FR-FAM-014 | The system shall reject family creation when `primaryPhone` or `emergencyPhone` already exists on another family. |
| FR-FAM-015 | The system shall restrict `BRANCH_MANAGER` family creation to the caller's branch. |
| FR-FAM-016 | The system shall list families with pagination, `status`, `branchId`, and `primaryPhone` filters. |
| FR-FAM-017 | The system shall restrict `BRANCH_MANAGER` family listing to the caller's branch and reject a `branchId` filter that points to a different branch. |
| FR-FAM-018 | The system shall reject `BRANCH_MANAGER` family listing when the caller has no branch assigned. |
| FR-FAM-019 | The system shall return a single non-deleted family by id, or `404` when no such family exists. |
| FR-FAM-020 | The system shall allow a family principal to read only their own family record and shall return `403` for any other family. |
| FR-FAM-021 | The system shall restrict `BRANCH_MANAGER` family detail access to the caller's branch. |
| FR-FAM-022 | The system shall allow `ADMIN`, `BRANCH_MANAGER`, and `FIELD_RESEARCHER` to update a family record and shall write an audit row with `action = UPDATE` and `oldValues`/`newValues`. |
| FR-FAM-023 | The system shall reject a family update when `primaryPhone` or `emergencyPhone` already exists on another family. |
| FR-FAM-024 | The system shall allow `FIELD_RESEARCHER` to update only families whose `status = PENDING`. |
| FR-FAM-025 | The system shall set `must_change_password = false` when a family's password is changed through the update endpoint. |
| FR-FAM-026 | The system shall allow `ADMIN` and `BRANCH_MANAGER` to verify a family whose `status = PENDING`, setting `status = VERIFIED`, `verified_by_id`, and `verified_at`, and shall write an audit row with `action = VERIFY`. |
| FR-FAM-027 | The system shall reject a verify request when the family is already `VERIFIED` or is `REJECTED`. |
| FR-FAM-028 | The system shall allow `ADMIN` and `BRANCH_MANAGER` to reject a family whose `status = PENDING` with a `rejectionReason` of 5 to 1000 characters, setting `status = REJECTED`, `verified_by_id`, and `verified_at`, and shall write an audit row with `action = REJECT`. |
| FR-FAM-029 | The system shall reject a reject request when the family is already `VERIFIED`. |
| FR-FAM-030 | The system shall allow only `ADMIN` to soft-delete a family, setting `deleted_at` and writing an audit row with `action = DELETE`. |
| FR-FAM-031 | The system shall allow `ADMIN`, `BRANCH_MANAGER`, and `FIELD_RESEARCHER` to create a family member and shall write an audit row with `action = CREATE` and `entityType = FAMILY_MEMBER`. |
| FR-FAM-032 | The system shall reject family member creation when the `nationalId` already exists on any family member. |
| FR-FAM-033 | The system shall maintain the invariant that a family has exactly one `HEAD` member at all times across create, update, delete, and request-approval flows. |
| FR-FAM-034 | The system shall enforce the disability, chronic disease, and higher-education conditional validation rules on family member payloads. |
| FR-FAM-035 | The system shall validate the family member `nationalId` as exactly 9 digits and the `birthDate` as not in the future. |
| FR-FAM-036 | The system shall apply the same family access rules to family member creation as to family updates, including `BRANCH_MANAGER` branch scoping and the `FIELD_RESEARCHER` pending-only rule. |
| FR-FAM-037 | The system shall list family members with pagination. |
| FR-FAM-038 | The system shall allow a family principal to list only the members of their own family, and shall apply the same access rules to `BRANCH_MANAGER` and `FIELD_RESEARCHER` as for family detail. |
| FR-FAM-039 | The system shall return a single family member when the member belongs to the family in the path, and `404` otherwise. |
| FR-FAM-040 | The system shall allow `ADMIN`, `BRANCH_MANAGER`, and `FIELD_RESEARCHER` to update a family member and shall write an audit row with `action = UPDATE` and `oldValues`/`newValues`. |
| FR-FAM-041 | The system shall reject family member updates that violate the single-`HEAD` invariant or produce a conflicting `nationalId`. |
| FR-FAM-042 | The system shall apply the same family access rules to family member updates as to family updates, including `BRANCH_MANAGER` branch scoping and the `FIELD_RESEARCHER` pending-only rule. |
| FR-FAM-043 | The system shall allow `ADMIN`, `BRANCH_MANAGER`, and `FIELD_RESEARCHER` to delete a family member, shall maintain the single-`HEAD` invariant, and shall write an audit row with `action = DELETE`. |
| FR-FAM-044 | The system shall allow `ADMIN`, `BRANCH_MANAGER`, and `FIELD_RESEARCHER` to create a family assessment and shall write an audit row with `action = CREATE` and `entityType = FAMILY`. |
| FR-FAM-045 | The system shall reject a second assessment for the same family with `409`. |
| FR-FAM-046 | The system shall return a family's assessment to `ADMIN`, `BRANCH_MANAGER`, `FIELD_RESEARCHER`, and the owning family principal, and `404` when no assessment exists. |
| FR-FAM-047 | The system shall allow `ADMIN`, `BRANCH_MANAGER`, and `FIELD_RESEARCHER` to update a family assessment and shall write an audit row with `action = UPDATE`. |
| FR-FAM-048 | The system shall allow a family principal to create an update request with a `title`, optional `family` and `assessment` changes, and optional member create/update/delete lists, and shall write an audit row with `action = CREATE` and `entityType = FAMILY_REQUEST`. |
| FR-FAM-049 | The system shall validate the requested member changes at request creation time against the resulting family state, including the single-`HEAD` invariant, `nationalId` uniqueness, membership checks, and duplicate-operation checks. |
| FR-FAM-050 | The system shall reject a new request when the family already has a pending request, and when the requested `primaryPhone` or `emergencyPhone` already exists on another family. |
| FR-FAM-051 | The system shall allow a family principal to list only their own requests with pagination. |
| FR-FAM-052 | The system shall allow `ADMIN` and `BRANCH_MANAGER` to list pending requests with pagination, scoped to the caller's branch for `BRANCH_MANAGER`. |
| FR-FAM-053 | The system shall return a single request to `ADMIN`, `BRANCH_MANAGER` within their branch, or the owning family principal, and `404` when no such request exists. |
| FR-FAM-054 | The system shall allow a family principal to cancel their own request while it is `PENDING`, setting `status = CANCELLED` and `cancellation_reason`, and shall write an audit row with `action = CANCEL`. |
| FR-FAM-055 | The system shall allow `ADMIN` and `BRANCH_MANAGER` to approve a pending request, applying the request's `afterData` to the family aggregate (fields, addresses, assessment, members) in a single transaction, and shall write an audit row with `action = APPROVE`. |
| FR-FAM-056 | The system shall reject an approval when the request is not `PENDING`, when the family no longer exists, or when the request's `afterData` violates the member invariants. |
| FR-FAM-057 | The system shall re-validate unique phone numbers and branch existence against the current state immediately before applying an approved request. |
| FR-FAM-058 | The system shall re-validate `primaryPhone`, `emergencyPhone`, `nationalId`, and `branchId` against the current state immediately before applying an approved request, and shall return `409` or `404` as appropriate. |
| FR-FAM-059 | The system shall reject an approval when the request's `afterData` sets `branchId` to a branch that is not the acting `BRANCH_MANAGER`'s branch. |
| FR-FAM-060 | The system shall record `reviewed_by_id` and `reviewed_at` on the request when it is approved or rejected. |
| FR-FAM-061 | The system shall allow `ADMIN` and `BRANCH_MANAGER` to reject a pending request with a `rejectionReason` of 5 to 1000 characters, leaving the family unchanged, and shall write an audit row with `action = REJECT`. |

---

## 3.2.5 Known gaps and notes

- **G-05 (authorization.md):** the scoping rule for `FIELD_RESEARCHER` family listing and detail is not stated in the API specification. The service implementation currently does not restrict `FIELD_RESEARCHER` list/detail by branch or by creator; the `FIELD_RESEARCHER` pending-only rule applies to edit operations only. This story set records the behaviour as implemented. The gap remains open in `docs/authorization.md` and should be resolved before the family module is signed off.
- **G-02 (authorization.md):** the distributor branch scoping rule is not implemented in this module; it belongs to the distribution module and is recorded there.
- **`family-requests` approve/reject route access:** the API specification restricts approve and reject to `ADMIN` and `BRANCH_MANAGER`; the service additionally enforces branch scoping for `BRANCH_MANAGER`. Both layers are captured in the relevant stories.
- **`family-requests` cancel route access:** the route is family-principal only. The service also enforces that the request belongs to the caller's family and that the request is `PENDING`. Both checks are captured in US-FAM-026.
- **`families` delete route access:** only `ADMIN` may call `DELETE /families/{familyId}`. The service additionally enforces that the family exists. Soft-deleted families are excluded from `GET /families` and `GET /families/{familyId}` results.

---

## Change log

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-14 | — | Initial family module functional requirements. Twenty-eight stories, fifteen scenarios, sixty-one FRs covering family authentication, family lifecycle, family members, family assessments, and the family-request workflow. |