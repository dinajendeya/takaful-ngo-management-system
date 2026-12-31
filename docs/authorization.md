# Takaful NGO Management System — Authorization & Roles Specification

**Document:** `docs/authorization.md`
**Version:** 1.1
**Status:** Draft for review
**Companion documents:** `docs/API-specification.md`, `docs/architecture.md`, `docs/database/schema.md`, `prisma/schema.prisma`

This document defines **who can do what** in the Takaful NGO Management System. It covers all authenticated principal types, the eight staff roles, the role × capability matrices, service-level scoping rules that the API specification cannot express, the middleware chain, and known gaps. Route-level detail (paths, methods, handlers) lives in `docs/API-specification.md` and is not duplicated here.

**Conventions used in the matrices:**

| Term | Meaning |
|---|---|
| `yes` | Allowed unconditionally |
| `no` | Denied |
| `public` | No authentication required |
| `authenticated` | Any valid authenticated principal (no role restriction) |
| `(own)` | Allowed only for records owned by / scoped to the caller |
| `(branch)` | Allowed only for records scoped to the caller's branch |
| `(project)` | Allowed only for records scoped to projects the caller manages |
| `(scoped)` | Allowed with service-level filtering described in section 3.2 |
| `yes*` | Allowed but subject to a service-level assertion documented in section 3.2 |

---

## 1. Principals & Authentication

The system recognises **four principal types** declared in the `PrincipalType` enum (`USER`, `FAMILY`, `DONOR`, `VOLUNTEER`). Only three of them have an authentication flow in the current API specification. The fourth is a record type, not a login-capable principal.

### 1.1 Staff users

- **Principal type:** `USER`
- **Storage:** `users` table
- **Roles:** 8 values of `UserRole` (see section 2)
- **Authentication:** JWT access token + refresh token; `users.refresh_token` is unique and nullable
- **Password:** bcrypt hash in `users.password_hash`
- **Password-change gate:** `users.must_change_password` — when `true`, the `require-password-changed` middleware blocks protected routes until the password is changed
- **Branch binding:** `users.branch_id` is optional; a user may have zero or one branch
- **Auth endpoints:** `POST /api/users/login`, `POST /api/users/refresh`, `POST /api/users/forgot-password`, `POST /api/users/reset-password`, `POST /api/users/verify-email`, `POST /api/users/resend-verification`, `POST /api/users/logout`, `GET /api/users/me`, `PATCH /api/users/change-password`

### 1.2 Family principal

- **Principal type:** `FAMILY`
- **Storage:** `families` table (`families.public_id` is the unique public identifier)
- **Roles:** none — a family is a single-role principal
- **Authentication:** JWT access token + refresh token; `families.refresh_token` is unique and nullable
- **Password:** bcrypt hash in `families.password_hash`
- **Password-change gate:** `families.must_change_password` — enforced by `require-family-password-changed` middleware on all protected family routes
- **Branch binding:** `families.branch_id` is required
- **Auth endpoints:** `POST /families/login`, `POST /families/refresh`, `POST /families/logout`, `GET /families/me`, `PATCH /families/password`
- **Self-scoping:** a family principal may only read its own family record, its own members, its own assessment, its own requests, and its own distribution receipts. Access is enforced by the family-authorization middleware plus the password-change gate.

### 1.3 Donor principal

- **Principal type:** `DONOR`
- **Storage:** `donors` table
- **Roles:** none — a donor is a single-role principal
- **Authentication:** JWT access token + refresh token; `donors.refresh_token` is unique and nullable
- **Password:** bcrypt hash in `donors.password_hash`
- **Password-change gate:** not declared in the schema; no `must_change_password` column on `donors`
- **Branch binding:** none — donors are not branch-scoped
- **Auth endpoints:** `POST /api/donors/register`, `POST /api/donors/login`, `POST /api/donors/refresh`, `POST /api/donors/forgot-password`, `POST /api/donors/reset-password`, `POST /api/donors/verify-email`, `POST /api/donors/resend-verification`, `POST /api/donors/logout`, `PATCH /api/donors/change-password`
- **Self-scoping:** a donor principal may only read and update its own donor profile, its own donor accounts, and its own donations. Admin and finance roles manage donors administratively.

### 1.4 Volunteer (record only — not a principal)

- **Principal type in enum:** `VOLUNTEER` exists in `PrincipalType` and in `AuditEntityType`
- **Storage:** `volunteers` table
- **Authentication:** **none** — no volunteer auth flow exists in the API specification
- **Access to volunteer endpoints:** `POST /api/volunteers/apply` and `PATCH /api/volunteers/{volunteerId}/cancel` are `public`; review, assignment, stipend payment, list, and get are staff-only (`ADMIN`, `HR`, `PROJECT_MANAGER`, `FINANCE_MANAGER` as listed in the matrix)
- **Design note:** volunteers are records reviewed by staff. The `PrincipalType.VOLUNTEER` enum value is currently unused for authentication and is retained for audit-log principal typing. See section 6, gap G-01.

### 1.5 Public endpoints

Endpoints with no authentication middleware attached:

- `GET /api/health`
- `GET /api/projects`, `GET /api/projects/{projectId}`
- `POST /api/volunteers/apply`, `PATCH /api/volunteers/{volunteerId}/cancel`
- `POST /api/auth/login`, `POST /api/auth/refresh`
- `POST /families/login`, `POST /families/refresh`
- `POST /api/donors/register`, `POST /api/donors/login`, `POST /api/donors/refresh`

---

## 2. Role Definitions

Eight staff roles are declared in the `UserRole` enum. All eight are staff-user principals (section 1.1).

**`ADMIN`**
- Purpose: system-wide administration and oversight; full access to every module including destructive and activation operations
- Home module: Identity & Access
- Typical assignee: system administrator / IT lead

**`HR`**
- Purpose: staff lifecycle and people operations; user account creation and activation; volunteer review and assignment; salary contracts and payroll generation
- Home module: Identity & Access, Volunteers, Salaries
- Typical assignee: human resources officer

**`BRANCH_MANAGER`**
- Purpose: branch-level operations; beneficiary intake and verification; family-request approval; inventory, parcel templates, and project creation; distribution execution; branch visibility scoping
- Home module: Branches, Family, Inventory, Project, Distribution
- Typical assignee: branch manager

**`FIELD_RESEARCHER`**
- Purpose: beneficiary intake and assessment; family creation and update; family member CRUD; family assessment CRUD
- Home module: Family
- Typical assignee: field researcher / social worker

**`INVENTORY_MANAGER`**
- Purpose: catalog and stock management; parcel template authoring; inventory and inventory transactions; parcel-aid management; inventory donation receipt
- Home module: Catalog, Parcels, Inventory, Donations (inventory side)
- Typical assignee: warehouse / inventory manager

**`FINANCE_MANAGER`**
- Purpose: financial accounts, expenses, and transactions; project funds, project expenses, and monetary aids; monetary donation receipt; salary payment execution; donor administration; volunteer stipend payment
- Home module: Financial, Project (finance side), Donations (finance side), Salaries, Donors
- Typical assignee: finance manager

**`PROJECT_MANAGER`**
- Purpose: project execution oversight; project funds, project expenses, and financial transactions scoped to assigned projects; volunteer assignment
- Home module: Project
- Typical assignee: project manager

**`DISTRIBUTOR`**
- Purpose: field distribution of parcels and monetary aid; distribution reads; project aid reads
- Home module: Distribution
- Typical assignee: field distributor

**Implicit access classes** (not roles in the enum, but appear in route access lists):

- `authenticated` — any valid authenticated staff user with no route-level role restriction (for example `GET /api/inventories`, `GET /api/templates`, `PATCH /api/users/me/avater`)
- `public` — no authentication (section 1.5)

---

## 3. Permission Model

### 3.1 RBAC (role → capability)

Role-level access is declared on routes through the `authorize` middleware (`authorize.middleware.ts`) and enforced inside services through policy functions (`canX()`). Section 4 presents the full role × capability matrices.

### 3.2 ABAC / service-level scoping rules

Role checks answer "is this role allowed to call this endpoint". Scoping rules answer "which rows is the caller allowed to see or mutate". These rules are enforced in services and policies, not in route middleware, and are therefore not visible in `docs/API-specification.md`.

**Branch scoping — `BRANCH_MANAGER`**

- `families` list and detail: restricted to the caller's branch (`families.branch_id = user.branch_id`)
- `inventories` list, detail, stock, create, update, deactivate: restricted to the caller's branch (`inventories.branch_id = user.branch_id`)
- `distributions` list and detail: restricted to the caller's branch (`distributions.branch_id = user.branch_id`)
- `branches` list and detail: own branch is returned in full; other branches are returned as summaries
- `family_requests` pending, approve, reject: restricted to requests belonging to families in the caller's branch
- `users` list and detail: `ADMIN` only; branch manager does not read users

**Project scoping — `PROJECT_MANAGER`**

- `project_funds` list and detail: restricted to funds where `projects.project_manager_id = user.id`
- `project_expenses` list, detail, create: restricted to expenses whose project fund belongs to a project where `projects.project_manager_id = user.id`
- `financial_transactions` list and detail: restricted to transactions whose `project_fund_id` belongs to a project where `projects.project_manager_id = user.id`
- `volunteer_assignments` list and create: restricted to projects where `projects.project_manager_id = user.id`

**Self-scoping — family principal**

- `GET /families/{familyId}`: allowed only when `familyId = principal.family_id`
- `GET /families/{familyId}/members`, `GET /families/{familyId}/members/{memberId}`: allowed only for the principal's own family
- `GET /families/{familyId}/assessment`: allowed only for the principal's own family
- `POST /family-requests`, `GET /family-requests/my`, `PATCH /family-requests/{requestId}/cancel`, `GET /family-requests/{requestId}`: allowed only for requests where `family_id = principal.family_id`; cancel is further restricted to `status = PENDING`
- `GET /api/distributions`, `GET /api/distributions/{distributionId}`: allowed only for distributions where the principal's family has a `family_received_parcels` or `family_received_monetaries` row

**Self-scoping — donor principal**

- `GET /api/donors/me`, `PATCH /api/donors/me`: own donor profile only
- `GET /api/donors/me/accounts`, `GET /api/donors/me/accounts/{accountId}`, `POST /api/donors/me/accounts`, `PATCH /api/donors/me/accounts/{accountId}`: own donor accounts only
- `POST /api/donations`, `GET /api/donations/my-donations`, `PATCH /api/donations/{donationId}/cancel`, `GET /api/donations/{donationId}`: own donations only; cancel is further restricted to donations in a cancellable status

**Password-change gate**

- Staff users with `users.must_change_password = true` are blocked by `require-password-changed` middleware on all protected routes except `POST /api/users/login`, `POST /api/users/refresh`, `PATCH /api/users/change-password`, and `POST /api/users/logout`
- Family principals with `families.must_change_password = true` are blocked by `require-family-password-changed` middleware on all protected family routes except `POST /families/login`, `POST /families/refresh`, `PATCH /families/password`, and `POST /families/logout`
- Donor principals have no password-change gate column; no equivalent middleware applies

**Inventory transaction type scoping**

- `INVENTORY_MANAGER` and `ADMIN` create inventory transactions of type `TRANSFER`, `PROJECT_ALLOCATION`, `ADJUSTMENT`, and `PACKING` through dedicated endpoints; `DONATION` and `DISTRIBUTION` types are created as side effects of donation receipt and distribution creation respectively, and are subject to the roles that own those flows

**Financial transaction source uniqueness**

- `financial_transactions` declares unique nullable foreign keys to `expenses`, `donations`, `project_expenses`, and `salary_payments`. A given source record may produce at most one financial transaction. Any role that creates a transaction must respect this uniqueness; the service returns a conflict error if a transaction already exists for the source record.

### 3.3 Soft delete and deactivation semantics

- **Soft delete** applies to `families` (`families.deleted_at`), `categories` (`categories.deleted_at`), and `items` (`items.deleted_at`). "Delete" endpoints perform a soft delete; list endpoints exclude soft-deleted rows by default. `GET /api/items` accepts `includeDeleted=true|false` (default `false`) to include soft-deleted items; no equivalent query flag exists for categories or families.
- **Deactivation** applies to `branches` (`is_active`), `users` (`is_active`), `inventories` (`is_active`), `financial_accounts` (`is_active`), and `donor_accounts` (`status = SUSPENDED|CLOSED`). Deactivation is reversible through the matching activate endpoint where one exists (`branches/{branchId}/activate`, `users/{userId}/activate`).
- **Delete vs deactivate:** `DELETE /families/{familyId}` is `ADMIN`-only and performs a soft delete. `DELETE /api/inventories/{inventoryId}` is a deactivation endpoint (handler `inventoryController.deactivate`) callable by `ADMIN` and `BRANCH_MANAGER`, not a hard delete. `DELETE /api/categories/{categoryId}` and `DELETE /api/items/{itemId}` are soft deletes (`ADMIN` only); `PATCH /api/items/{itemId}/restore` reverses the item soft delete (`ADMIN` only). `DELETE /api/templates/{templateId}` is an archive endpoint (handler `templateController.archive`, `ADMIN` only), setting `parcel_templates.status = ARCHIVED`. `DELETE /api/financial/accounts/{accountId}` is a deactivation endpoint (`ADMIN`, `FINANCE_MANAGER`).

### 3.4 Audit scoping

`GET /api/audits` is callable by `ADMIN`, `FINANCE_MANAGER`, `INVENTORY_MANAGER`, `BRANCH_MANAGER`, and `PROJECT_MANAGER`. The route accepts `action`, `entityType`, `userId`, `startDate`, `endDate`, `branchId`, `projectId`, `page`, and `limit` query parameters. The API specification does not state per-role scoping rules. The intended rules — to be confirmed and enforced in the audit service — are:

- `ADMIN`: no scoping; all audit rows
- `BRANCH_MANAGER`: rows where `audit_logs.branch_id = user.branch_id`
- `PROJECT_MANAGER`: rows where `audit_logs.project_id` belongs to a project where `projects.project_manager_id = user.id`
- `FINANCE_MANAGER` and `INVENTORY_MANAGER`: rows whose `entity_type` is within their module's entity set (finance: `FINANCIAL_ACCOUNT`, `FINANCIAL_TRANSACTION`, `EXPENSE_CATEGORY`, `EXPENSE`, `PROJECT_EXPENSE`, `SALARY`, `DONATION`, `MONETARY_DONATION`; inventory: `INVENTORY`, `INVENTORY_TRANSACTION`, `ITEM`, `CATEGORY`, `PARCEL`, `ITEM_DONATION`, `PARCEL_DONATION`)

These rules are recorded here as intended behaviour and flagged in section 6 (gap G-03) until enforced in code.

---

## 4. Permissions Matrix

Route-level detail (effective paths, handlers, declared query parameters) is in `docs/API-specification.md`. This section groups routes by capability.

### 4.1 Identity & Access

| Capability | ADMIN | HR | BRANCH_MGR | FIELD_RES | INV_MGR | FIN_MGR | PROJ_MGR | DIST | Other |
|---|---|---|---|---|---|---|---|---|---|
| Login/refresh (staff) | public | public | public | public | public | public | public | public | — |
| Get own profile `/auth/me` | authenticated | authenticated | authenticated | authenticated | authenticated | authenticated | authenticated | authenticated | — |
| Change own password | authenticated | authenticated | authenticated | authenticated | authenticated | authenticated | authenticated | authenticated | — |
| Logout | authenticated | authenticated | authenticated | authenticated | authenticated | authenticated | authenticated | authenticated | — |
| Update own avatar | authenticated | authenticated | authenticated | authenticated | authenticated | authenticated | authenticated | authenticated | — |
| List users / get user | yes | no | no | no | no | no | no | no | — |
| Create/update user | yes | yes | no | no | no | no | no | no | — |
| Activate/deactivate user | yes | yes | no | no | no | no | no | no | — |
| Read audit logs | yes | no | yes (branch) | no | yes (scoped) | yes (scoped) | yes (project) | no | — |

`(scoped)` for audit read is defined in section 3.4: finance and inventory managers see only entity types belonging to their module.

### 4.2 Branches

| Capability | ADMIN | BRANCH_MGR | Other roles |
|---|---|---|---|
| Create branch | yes | no | no |
| Update branch | yes | no | no |
| Activate/deactivate branch | yes | no | no |
| List branches | yes | yes (branch) | no |
| Get branch | yes | yes (branch) | no |

`(branch)` for branch manager: own branch returned in full, other branches returned as summaries.

### 4.3 Family / Beneficiary

| Capability | ADMIN | BRANCH_MGR | FIELD_RES | Family principal |
|---|---|---|---|---|
| Create family | yes | yes | yes | no |
| List families | yes | yes (branch) | yes* (scoped) | no |
| Get family | yes | yes (branch) | yes* (scoped) | yes (own) |
| Update family | yes | yes | yes | no |
| Verify / reject family | yes | yes | no | no |
| Delete family (soft) | yes | no | no | no |
| Create / update / delete members | yes | yes | yes | no |
| List / get members | yes | yes (branch) | yes* (scoped) | yes (own) |
| Create / update assessment | yes | yes | yes | no |
| Get assessment | yes | yes (branch) | yes* (scoped) | yes (own) |

`yes* (scoped)` for field researcher is subject to the scoping rule recorded in gap G-05: either branch scoping or creator scoping (`families.created_by = user.id`), pending confirmation.

### 4.4 Family Requests

| Capability | Family principal | ADMIN | BRANCH_MGR |
|---|---|---|---|
| Create request (own family) | yes (own) | no | no |
| List my requests | yes (own) | no | no |
| List pending requests | no | yes* (scoped) | yes (branch) |
| Get request | yes (own) | yes | yes (branch) |
| Cancel request | yes (own, `status = PENDING`) | no | no |
| Approve request | no | yes | yes |
| Reject request | no | yes | yes |

`yes* (scoped)` for admin pending-request list is unscoped by branch (admin sees all branches); the `(scoped)` tag applies to the branch-manager column. Family principal access is additionally gated by `require-family-password-changed` and the family-authorization middleware.

### 4.5 Catalog & Parcels

| Capability | ADMIN | BRANCH_MGR | INV_MGR | Authenticated |
|---|---|---|---|---|
| List / get categories | yes | no | yes | no |
| Create / update category | yes | yes | yes | no |
| Delete category (soft) | yes | no | no | no |
| List / get items | yes | no | yes | no |
| Create / update item | yes | yes | yes | no |
| Delete item (soft) | yes | no | no | no |
| Restore item | yes | no | no | no |
| List / get parcel templates | yes | yes | yes | authenticated |
| Create / update template | yes | yes | yes | no |
| Archive template | yes | no | no | no |

### 4.6 Inventory & Transactions

| Capability | ADMIN | BRANCH_MGR | INV_MGR | Authenticated |
|---|---|---|---|---|
| List / get inventories | yes | yes (branch) | yes | authenticated |
| Get inventory stock | yes | yes (branch) | yes | authenticated |
| Create / update inventory | yes | yes (branch) | yes | no |
| Deactivate inventory | yes | yes (branch) | no | no |
| List / get inventory transactions | yes | no | yes | no |
| Create transfer / allocation / adjustment / packing | yes | no | yes | no |

`(branch)` for branch manager: restricted to `inventories.branch_id = user.branch_id`.

### 4.7 Projects & Aids

| Capability | ADMIN | BRANCH_MGR | INV_MGR | FIN_MGR | PROJ_MGR | DIST | Public |
|---|---|---|---|---|---|---|---|
| List / get project | yes | yes | yes | yes | yes | yes | public |
| Create / update project | yes | yes | no | no | no | no | no |
| Cancel project | yes | no | no | no | no | no | no |
| List / get project parcel aids | yes | yes | yes | no | yes | yes | no |
| Create / update parcel aid | yes | no | yes | no | no | no | no |
| Cancel parcel aid | yes | no | yes | no | no | no | no |
| List / get project monetary aids | yes | yes | no | yes | yes | yes | no |
| Create / update monetary aid | yes | no | no | yes | no | no | no |
| Cancel monetary aid | yes | no | no | yes | no | no | no |
| List / get project funds | yes | no | no | yes | yes (project) | no | no |
| List / get project expenses | yes | no | no | yes | yes (project) | no | no |
| Create project expense | yes | no | no | yes | yes (project) | no | no |

`(project)` for project manager: restricted to `projects.project_manager_id = user.id`.

### 4.8 Distributions

| Capability | ADMIN | BRANCH_MGR | INV_MGR | FIN_MGR | PROJ_MGR | DIST | Family principal |
|---|---|---|---|---|---|---|---|
| List / get distributions | yes | yes (branch) | yes (scoped) | yes (scoped) | yes (project) | yes (scoped) | yes (own) |
| Create monetary distribution | yes | yes | no | yes | no | yes | no |
| Create parcel distribution | yes | yes | no | no | no | yes | no |

`(scoped)` for inventory manager, finance manager, and distributor: filtered by `branchId`, `projectId`, `familyId` as applicable; for distributor the exact rule is gap G-02. Family principal sees only distributions where their family received parcels or monetary aid.

### 4.9 Donations

| Capability | Donor principal | ADMIN | FIN_MGR | INV_MGR |
|---|---|---|---|---|
| Register / login / refresh | public | — | — | — |
| Get / update own profile | yes (own) | no | no | no |
| Manage own donor accounts | yes (own) | no | no | no |
| Create donation | yes (own) | no | no | no |
| List own donations | yes (own) | no | no | no |
| Cancel own donation | yes (own) | no | no | no |
| Get donation | yes (own) | yes | no | no |
| List all donations | no | yes | no | no |
| List donations by donor | no | yes | no | no |
| Admin create donor | no | yes | yes | no |
| List / get / update donors | no | yes | yes | no |
| List donor accounts (admin) | no | yes | yes | no |
| Get / update donor account (admin) | no | yes | yes | no |
| Receive financial donation | no | yes | yes | no |
| Receive inventory donation | no | yes | no | yes |
| List inventory donations | no | yes | no | yes |
| List financial donations | no | yes | yes | no |

### 4.10 Financial

| Capability | ADMIN | FIN_MGR | PROJ_MGR | BRANCH_MGR |
|---|---|---|---|---|
| List / get financial accounts | yes | yes | no | no |
| Create / update financial account | yes | yes | no | no |
| Deactivate financial account | yes | yes | no | no |
| List / get financial expenses | yes | yes | no | no |
| Create financial expense | yes | yes | no | no |
| List / get financial transactions | yes | yes | yes (project) | no |
| Create financial transfer | yes | yes | no | yes |
| Create financial allocation | yes | yes | no | no |
| Create financial adjustment | yes | yes | no | no |

`(project)` for project manager: restricted to transactions whose `project_fund_id` belongs to a project where `projects.project_manager_id = user.id`.

### 4.11 Salaries

| Capability | ADMIN | HR | FIN_MGR |
|---|---|---|---|
| Create salary contract | yes | yes | yes |
| List salary contracts | yes | yes | yes |
| Get active contract | yes | yes | yes |
| Generate payroll | yes | yes | yes |
| List / get salary payments | yes | yes | yes |
| Update pending payment | yes | no | yes |
| Pay salary | yes | no | yes |

### 4.12 Volunteers

| Capability | Public | ADMIN | HR | PROJ_MGR | FIN_MGR |
|---|---|---|---|---|---|
| Apply | public | — | — | — | — |
| Cancel own application | public | — | — | — | — |
| Review volunteer | no | yes | yes | no | no |
| Assign to project | no | yes | yes | yes (project) | no |
| Pay stipend | no | yes | no | no | yes |
| List / get volunteers | no | yes | yes | yes (project) | no |

`(project)` for project manager: restricted to projects where `projects.project_manager_id = user.id`.

### 4.13 Health

| Capability | Access |
|---|---|
| `GET /api/health` | public |

---

## 5. Middleware Chain

Route protection is applied through a chain of Express middlewares declared in `src/common/middlewares/` and composed in each module router. The general order is:

`authenticate` → `authorize(roles)` → `require-password-changed` / `require-family-password-changed` → policy / service assertion

**Middleware roles**

- `authenticate.middleware.ts` — validates the JWT access token and attaches the principal to the request. Applied to every route not marked `public`.
- `authorize.middleware.ts` — checks that the authenticated staff user's `role` is in the route's allowed role list. Applied to routes with role restrictions. Not used on family or donor routes, where principal type plus self-scoping governs access.
- `require-password-changed.middleware.ts` — blocks staff users with `users.must_change_password = true` from protected routes until the password is changed.
- `require-family-password-changed.middleware.ts` — blocks family principals with `families.must_change_password = true` from protected family routes until the password is changed.
- `validate.middleware.ts` — validates request input against Zod schemas. Not an authorization middleware, but listed here because its placement affects which errors are returned before authorization failures.
- `upload.middleware.ts` — handles multipart uploads (avatar update). Not an authorization middleware.

**Routes that skip `authenticate`** — the `public` endpoints listed in section 1.5.

**Routes that skip `authorize(roles)`** — routes marked `authenticated` in section 4 (no role restriction), all family-principal routes (principal type plus self-scoping governs), and all donor-principal routes (principal type plus self-scoping governs).

**Routes that skip the password-change gate** — auth endpoints (`login`, `refresh`, `logout`, `change-password`) and the matching `me` endpoint where applicable. All other protected staff routes and family routes pass through the gate.

**Known middleware placement issue** — `GET /api/users` calls `validate(listUsersQuerySchema)` without specifying the query source, so the validation middleware validates the request body while the handler reads `req.query`. This is a validation defect, not an authorization defect, but it is recorded here because it appears in the same middleware chain and is referenced in section 6 (gap G-04).

---

## 6. Known Gaps & Open Questions

| ID | Gap | Impact | Owner | Status |
|---|---|---|---|---|
| G-01 | Volunteer is not a login-capable principal despite `PrincipalType.VOLUNTEER` existing in the enum. Volunteers apply and are reviewed by staff; they cannot log in to view their own assignment or stipend status. | Volunteers have no self-service access. The enum value is currently used only for audit principal typing. | Product / backend | Open — confirm whether volunteer auth is in scope for v1 |
| G-02 | Distributor branch scoping rule is undefined. `distributions` rows carry `branch_id`, `project_id`, and `distributed_by`, but the API specification does not state whether a distributor may create distributions for projects outside their branch. | Potential cross-branch distribution creation. | Backend / product | Open — decide whether to enforce `distributions.branch_id = user.branch_id` at creation |
| G-03 | Audit scoping for non-`ADMIN` roles is undefined in the API specification. `GET /api/audits` is open to `BRANCH_MANAGER`, `FINANCE_MANAGER`, `INVENTORY_MANAGER`, and `PROJECT_MANAGER` without documented row-level scoping. | Non-admin roles may read audit rows outside their scope. | Backend | Open — enforce the scoping rules proposed in section 3.4 |
| G-04 | `GET /api/users` calls `validate(listUsersQuerySchema)` without specifying the query source; the validation middleware validates the request body while the handler reads `req.query`. | Query validation and defaulting are not applied; pagination defaults may not be enforced on this endpoint. | Backend | Open — pass the query source to `validate` |
| G-05 | Field researcher family scoping rule is undefined. The API specification does not state whether `FIELD_RESEARCHER` sees families in their branch, families they created (`families.created_by = user.id`), or all families. | Potential over- or under-visibility for field researchers. | Backend / product | Open — decide between branch scoping and creator scoping; record the decision in section 3.2 |
| G-06 | Donor principal has no password-change gate. `donors` has no `must_change_password` column and no equivalent middleware. | A donor registered by an admin (if that flow is added) cannot be forced to change an initial password. | Backend | Open — confirm whether admin-created donors are in scope; if so, add the column and middleware |
| G-07 | `financial_transactions` source uniqueness is enforced by unique nullable foreign keys (`expense_category_id`, `donation_id`, `project_expense_id`, `salary_payment_id`), but the error contract for a duplicate source record is not documented. | Clients cannot distinguish a duplicate-source conflict from other validation errors. | Backend | Open — document the conflict response shape in the API specification |
| G-08 | `DELETE /api/inventories/{inventoryId}` and `DELETE /api/financial/accounts/{accountId}` are deactivation endpoints, while `DELETE /families/{familyId}`, `DELETE /api/categories/{categoryId}`, and `DELETE /api/items/{itemId}` are soft deletes, and `DELETE /api/templates/{templateId}` is an archive. The naming is inconsistent across modules. | Clients may assume uniform delete semantics. | Backend / API design | Open — document the per-module semantics in the API specification (this document records them in section 3.3) |

---

## 7. Change Log

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-14 | — | Initial authorization specification derived from `docs/API-specification.md`, `docs/architecture.md`, `docs/database/schema.md`, and `prisma/schema.prisma`. Defines four principal types, eight staff roles, role × capability matrix, scoping rules, middleware chain, and eight open gaps. |
| 1.1 | 2026-12-14 | — | Replaced emoji markers in the permissions matrices with the terminology table (`yes`, `no`, `public`, `authenticated`, `(own)`, `(branch)`, `(project)`, `(scoped)`, `yes*`). Reformatted the role definitions in section 2 so each role's permissions are listed on separate lines per module rather than as a paragraph. |