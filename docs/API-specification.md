# Takaful API Specification

This specification reflects the Express routers currently mounted by `src/app.ts` and their nested route definitions. It documents effective paths (not router-relative paths), HTTP methods, route handlers, authentication/authorization middleware, and declared query parameters. It does not describe endpoints that are not registered.

## Conventions and scope

- There is no global `/api/v1` prefix. The `/api` prefix appears only on mounts that define it; family routes are mounted at `/families` and `/family-requests`.
- `{id}`-style placeholders are documentation notation for Express `:param` segments. More descriptive placeholder names are used where the route purpose is clear.
- `Public` means no authentication middleware is attached. `Authenticated` means a valid authenticated principal is required, with no route-level role restriction.
- Role names below are the application's `UserRole` values. `Family principal` and `Donor principal` refer to their respective authenticated principal types.
- Query parameters are listed only where a route validates or consumes a query schema. `page` defaults to `1`; `limit` defaults to `20` and is capped at `100` where the shared pagination schema is used.
- Unless noted otherwise, request-body and path-parameter validation follows the schemas attached to each route.

## Route inventory

### `auth/user-auth`

Mount: `/api/auth` · 5 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| POST | `/api/auth/login` | `authController.login` | Public | — |
| POST | `/api/auth/refresh` | `authController.refresh` | Public | — |
| POST | `/api/auth/logout` | `authController.logout` | Authenticated user principal | — |
| GET | `/api/auth/me` | `authController.me` | Authenticated user principal | — |
| PATCH | `/api/auth/change-password` | `authController.changePassword` | Authenticated user principal | — |

### `auth/users`

Mount: `/api/users` · 7 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| GET | `/api/users` | `userController.list` | `ADMIN` | `search`, `page`, `limit`* |
| GET | `/api/users/{userId}` | `userController.get` | `ADMIN` | — |
| POST | `/api/users` | `userController.create` | `ADMIN`, `HR` | — |
| PATCH | `/api/users/{userId}` | `userController.update` | `ADMIN`, `HR` | — |
| PATCH | `/api/users/{userId}/activate` | `userController.activate` | `ADMIN`, `HR` | — |
| PATCH | `/api/users/{userId}/deactivate` | `userController.deactivate` | `ADMIN`, `HR` | — |
| PATCH | `/api/users/me/avater` | `userController.updateAvatar` | Authenticated | — |

`*` The list schema declares `search`, `page`, and `limit`, but the route calls `validate(listUsersQuerySchema)` without specifying the query source. The validation middleware therefore validates the request body by default, while the list handler reads `req.query`. Query validation/defaulting is consequently not wired correctly on this endpoint; this documentation records the declared and consumed parameters without changing the source.

### `family/family-auth`

Nested mount: `/families` · 5 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| POST | `/families/login` | `controller.login` | Public | — |
| POST | `/families/refresh` | `controller.refresh` | Public | — |
| GET | `/families/me` | `controller.me` | Family principal | — |
| POST | `/families/logout` | `controller.logout` | Family principal | — |
| PATCH | `/families/password` | `controller.changePassword` | Family principal | — |

### `family/families`

Mount: `/families` · 7 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| POST | `/families` | `controller.create` | `ADMIN`, `BRANCH_MANAGER`, `FIELD_RESEARCHER` | — |
| GET | `/families` | `controller.list` | `ADMIN`, `BRANCH_MANAGER`, `FIELD_RESEARCHER` | `status`, `branchId`, `primaryPhone`, `page`, `limit` |
| GET | `/families/{familyId}` | `controller.get` | Family principal or `ADMIN`, `BRANCH_MANAGER`, `FIELD_RESEARCHER` | — |
| PATCH | `/families/{familyId}` | `controller.update` | `ADMIN`, `BRANCH_MANAGER`, `FIELD_RESEARCHER` | — |
| PATCH | `/families/{familyId}/verify` | `controller.verify` | `ADMIN`, `BRANCH_MANAGER` | — |
| PATCH | `/families/{familyId}/reject` | `controller.reject` | `ADMIN`, `BRANCH_MANAGER` | — |
| DELETE | `/families/{familyId}` | `controller.remove` | `ADMIN` | — |

The family-detail, update, verify, reject, and delete routes also apply the family-password-changed middleware. Family-principal access to the detail route is subject to the family authorization middleware.

### `family/family-members`

Nested mount: `/families/{familyId}/members` · 5 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| POST | `/families/{familyId}/members` | `controller.create` | `ADMIN`, `BRANCH_MANAGER`, `FIELD_RESEARCHER` | — |
| GET | `/families/{familyId}/members` | `controller.list` | Family principal or `ADMIN`, `BRANCH_MANAGER`, `FIELD_RESEARCHER` | `page`, `limit` |
| GET | `/families/{familyId}/members/{memberId}` | `controller.get` | Family principal or `ADMIN`, `BRANCH_MANAGER`, `FIELD_RESEARCHER` | — |
| PATCH | `/families/{familyId}/members/{memberId}` | `controller.update` | `ADMIN`, `BRANCH_MANAGER`, `FIELD_RESEARCHER` | — |
| DELETE | `/families/{familyId}/members/{memberId}` | `controller.remove` | `ADMIN`, `BRANCH_MANAGER`, `FIELD_RESEARCHER` | — |

The nested member routes require authentication and apply the family-password-changed middleware.

### `family/family-assessments`

Nested mount: `/families/{familyId}/assessment` · 3 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| POST | `/families/{familyId}/assessment` | `controller.create` | `ADMIN`, `BRANCH_MANAGER`, `FIELD_RESEARCHER` | — |
| GET | `/families/{familyId}/assessment` | `controller.get` | Family principal or `ADMIN`, `BRANCH_MANAGER`, `FIELD_RESEARCHER` | — |
| PATCH | `/families/{familyId}/assessment` | `controller.update` | `ADMIN`, `BRANCH_MANAGER`, `FIELD_RESEARCHER` | — |

These routes require authentication and apply the family-password-changed middleware.

### `family/family-requests`

Mount: `/family-requests` · 7 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| POST | `/family-requests` | `controller.create` | Family principal | — |
| GET | `/family-requests/my` | `controller.my` | Family principal | `page`, `limit` |
| GET | `/family-requests/pending` | `controller.pending` | `ADMIN`, `BRANCH_MANAGER` | `page`, `limit` |
| GET | `/family-requests/{requestId}` | `controller.get` | Family principal or `ADMIN`, `BRANCH_MANAGER` | — |
| PATCH | `/family-requests/{requestId}/cancel` | `controller.cancel` | Family principal | — |
| PATCH | `/family-requests/{requestId}/approve` | `controller.approve` | `ADMIN`, `BRANCH_MANAGER` | — |
| PATCH | `/family-requests/{requestId}/reject` | `controller.reject` | `ADMIN`, `BRANCH_MANAGER` | — |

The family-principal routes apply the family-password-changed middleware. Access to an individual request is additionally governed by the family authorization middleware.

### `branches`

Mount: `/api/branches` · 6 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| POST | `/api/branches` | `branchController.create` | `ADMIN` | — |
| GET | `/api/branches` | `branchController.findAll` | `ADMIN`, `BRANCH_MANAGER` | `search`, `governorate`, `isActive`, `page`, `limit` |
| GET | `/api/branches/{branchId}` | `branchController.findOne` | `ADMIN`, `BRANCH_MANAGER` | — |
| PATCH | `/api/branches/{branchId}` | `branchController.update` | `ADMIN` | — |
| PATCH | `/api/branches/{branchId}/activate` | `branchController.activate` | `ADMIN` | — |
| PATCH | `/api/branches/{branchId}/deactivate` | `branchController.deactivate` | `ADMIN` | — |

Branch-manager responses are visibility-scoped by the service: their own branch is returned in full, while other branches are represented as summaries.

### `catalog/categories`

Mount: `/api/categories` · 5 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| GET | `/api/categories` | `categoryController.findAll` | `ADMIN`, `INVENTORY_MANAGER` | `page`, `limit` |
| GET | `/api/categories/{categoryId}` | `categoryController.findOne` | `ADMIN`, `INVENTORY_MANAGER` | — |
| POST | `/api/categories` | `categoryController.create` | `ADMIN`, `BRANCH_MANAGER`, `INVENTORY_MANAGER` | — |
| PATCH | `/api/categories/{categoryId}` | `categoryController.update` | `ADMIN`, `BRANCH_MANAGER`, `INVENTORY_MANAGER` | — |
| DELETE | `/api/categories/{categoryId}` | `categoryController.remove` | `ADMIN` | — |

### `catalog/items`

Mount: `/api/items` · 6 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| GET | `/api/items` | `itemController.findAll` | `ADMIN`, `INVENTORY_MANAGER` | `categoryId`, `search`, `includeDeleted`, `page`, `limit` |
| GET | `/api/items/{itemId}` | `itemController.findOne` | `ADMIN`, `INVENTORY_MANAGER` | — |
| POST | `/api/items` | `itemController.create` | `ADMIN`, `BRANCH_MANAGER`, `INVENTORY_MANAGER` | — |
| PATCH | `/api/items/{itemId}` | `itemController.update` | `ADMIN`, `BRANCH_MANAGER`, `INVENTORY_MANAGER` | — |
| DELETE | `/api/items/{itemId}` | `itemController.remove` | `ADMIN` | — |
| PATCH | `/api/items/{itemId}/restore` | `itemController.restore` | `ADMIN` | — |

`includeDeleted` accepts the string values `true` or `false`; it defaults to `false`.

### `parcels`

Mount: `/api/templates` · 5 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| GET | `/api/templates` | `templateController.findAll` | Authenticated | `search`, `status`, `page`, `limit` |
| GET | `/api/templates/{templateId}` | `templateController.findOne` | Authenticated | — |
| POST | `/api/templates` | `templateController.create` | `ADMIN`, `BRANCH_MANAGER`, `INVENTORY_MANAGER` | — |
| PATCH | `/api/templates/{templateId}` | `templateController.update` | `ADMIN`, `BRANCH_MANAGER`, `INVENTORY_MANAGER` | — |
| DELETE | `/api/templates/{templateId}` | `templateController.archive` | `ADMIN` | — |

### `inventory/inventories`

Mount: `/api/inventories` · 6 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| GET | `/api/inventories` | `inventoryController.findAll` | Authenticated | `search`, `page`, `limit` |
| GET | `/api/inventories/{inventoryId}` | `inventoryController.findOne` | Authenticated | — |
| GET | `/api/inventories/{inventoryId}/stock` | `inventoryController.findStock` | Authenticated | — |
| POST | `/api/inventories` | `inventoryController.create` | `ADMIN`, `BRANCH_MANAGER`, `INVENTORY_MANAGER` | — |
| PATCH | `/api/inventories/{inventoryId}` | `inventoryController.update` | `ADMIN`, `BRANCH_MANAGER`, `INVENTORY_MANAGER` | — |
| DELETE | `/api/inventories/{inventoryId}` | `inventoryController.deactivate` | `ADMIN`, `BRANCH_MANAGER` | — |

Branch managers are restricted by service logic to their own branch for inventory operations.

### `inventory/transactions`

Mount: `/api/inventory-transactions` · 6 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| GET | `/api/inventory-transactions` | `transactionController.findAll` | `ADMIN`, `INVENTORY_MANAGER` | `transactionType`, `search`, `page`, `limit` |
| GET | `/api/inventory-transactions/{transactionId}` | `transactionController.findOne` | `ADMIN`, `INVENTORY_MANAGER` | — |
| POST | `/api/inventory-transactions/transfer` | `transactionController.createTransfer` | `ADMIN`, `INVENTORY_MANAGER` | — |
| POST | `/api/inventory-transactions/allocation` | `transactionController.createAllocation` | `ADMIN`, `INVENTORY_MANAGER` | — |
| POST | `/api/inventory-transactions/adjustment` | `transactionController.createAdjustment` | `ADMIN`, `INVENTORY_MANAGER` | — |
| POST | `/api/inventory-transactions/packing` | `transactionController.createPacking` | `ADMIN`, `INVENTORY_MANAGER` | — |

### `project/projects`

Mount: `/api/projects` · 8 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| GET | `/api/projects` | `projectController.findAll` | Public | `search`, `status`, `page`, `limit` |
| GET | `/api/projects/{projectId}` | `projectController.findOne` | Public | — |
| POST | `/api/projects` | `projectController.create` | `ADMIN`, `BRANCH_MANAGER` | — |
| PATCH | `/api/projects/{projectId}` | `projectController.update` | `ADMIN`, `BRANCH_MANAGER` | — |
| PATCH | `/api/projects/{projectId}/cancel` | `projectController.cancel` | `ADMIN` | — |
| GET | `/api/projects/{projectId}/project-parcels` | `parcelAidController.findAll` | `ADMIN`, `BRANCH_MANAGER`, `DISTRIBUTOR`, `INVENTORY_MANAGER`, `PROJECT_MANAGER` | — |
| GET | `/api/projects/{projectId}/parcels/{parcelTemplateId}` | `parcelAidController.findOne` | `ADMIN`, `BRANCH_MANAGER`, `DISTRIBUTOR`, `INVENTORY_MANAGER`, `PROJECT_MANAGER` | — |
| PATCH | `/api/projects/{projectId}/parcels/{parcelTemplateId}/cancel` | `parcelAidController.cancel` | `ADMIN`, `INVENTORY_MANAGER` | — |

The two project read routes are public. The three parcel routes are protected by authentication and their listed role checks.

### `project/monetary-aids`

Nested mount: `/api/projects/{projectId}/monetary-aids` · 5 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| POST | `/api/projects/{projectId}/monetary-aids` | `monetaryAidController.create` | `ADMIN`, `FINANCE_MANAGER` | — |
| PATCH | `/api/projects/{projectId}/monetary-aids/{aidId}/cancel` | `monetaryAidController.cancel` | `ADMIN`, `FINANCE_MANAGER` | — |
| PATCH | `/api/projects/{projectId}/monetary-aids/{aidId}` | `monetaryAidController.update` | `ADMIN`, `FINANCE_MANAGER` | — |
| GET | `/api/projects/{projectId}/monetary-aids/{aidId}` | `monetaryAidController.findOne` | `ADMIN`, `FINANCE_MANAGER`, `BRANCH_MANAGER`, `DISTRIBUTOR`, `PROJECT_MANAGER` | — |
| GET | `/api/projects/{projectId}/monetary-aids` | `monetaryAidController.listByProject` | `ADMIN`, `FINANCE_MANAGER`, `BRANCH_MANAGER`, `DISTRIBUTOR`, `PROJECT_MANAGER` | — |

These routes inherit authentication from the parent project router.

### `project/parcel-aids`

Nested mount: `/api/projects/{projectId}/parcel-aids` · 5 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| POST | `/api/projects/{projectId}/parcel-aids` | `parcelAidController.create` | `ADMIN`, `INVENTORY_MANAGER` | — |
| PATCH | `/api/projects/{projectId}/parcel-aids/{aidId}/cancel` | `parcelAidController.cancelAid` | `ADMIN`, `INVENTORY_MANAGER` | — |
| PATCH | `/api/projects/{projectId}/parcel-aids/{aidId}` | `parcelAidController.update` | `ADMIN`, `INVENTORY_MANAGER` | — |
| GET | `/api/projects/{projectId}/parcel-aids/{aidId}` | `parcelAidController.findAid` | `ADMIN`, `INVENTORY_MANAGER`, `BRANCH_MANAGER`, `DISTRIBUTOR`, `PROJECT_MANAGER` | — |
| GET | `/api/projects/{projectId}/parcel-aids` | `parcelAidController.listByProject` | `ADMIN`, `INVENTORY_MANAGER`, `BRANCH_MANAGER`, `DISTRIBUTOR`, `PROJECT_MANAGER` | — |

These routes inherit authentication from the parent project router.

### `project/project-funds`

Mount: `/api/project-funds` · 2 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| GET | `/api/project-funds` | `fundController.findAll` | `ADMIN`, `FINANCE_MANAGER`, `PROJECT_MANAGER` | `projectId`, `financialAccountId`, `page`, `limit` |
| GET | `/api/project-funds/{fundId}` | `fundController.findOne` | `ADMIN`, `FINANCE_MANAGER`, `PROJECT_MANAGER` | — |

Project managers are restricted to funds associated with their assigned projects.

### `project/expenses`

Mount: `/api/project-expenses` · 3 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| GET | `/api/project-expenses` | `expenseController.findAll` | `ADMIN`, `FINANCE_MANAGER`, `PROJECT_MANAGER` | `projectFundId`, `category`, `volunteerId`, `page`, `limit` |
| GET | `/api/project-expenses/{expenseId}` | `expenseController.findOne` | `ADMIN`, `FINANCE_MANAGER`, `PROJECT_MANAGER` | — |
| POST | `/api/project-expenses` | `expenseController.create` | `ADMIN`, `FINANCE_MANAGER`, `PROJECT_MANAGER` | — |

Project managers are limited by service logic to expenses and funds for their assigned projects.

### `distribution/distributions`

Mount: `/api/distributions` · 2 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| GET | `/api/distributions` | `distributionController.findAll` | Family principal or `ADMIN`, `FINANCE_MANAGER`, `INVENTORY_MANAGER`, `BRANCH_MANAGER`, `DISTRIBUTOR`, `PROJECT_MANAGER` | `type`, `projectId`, `distributorId`, `branchId`, `familyId`, `startDate`, `endDate`, `page`, `limit` |
| GET | `/api/distributions/{distributionId}` | `distributionController.findOne` | Family principal or `ADMIN`, `FINANCE_MANAGER`, `INVENTORY_MANAGER`, `BRANCH_MANAGER`, `DISTRIBUTOR`, `PROJECT_MANAGER` | — |

Family-principal access is handled by the family authorization middleware.

### `distribution/monetary-distributions`

Mount: `/api/distributions/monetary` · 1 endpoint

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| POST | `/api/distributions/monetary` | `monetaryDistributionController.create` | `ADMIN`, `FINANCE_MANAGER`, `BRANCH_MANAGER`, `DISTRIBUTOR` | — |

### `distribution/parcel-distributions`

Mount: `/api/distributions/parcels` · 1 endpoint

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| POST | `/api/distributions/parcels` | `parcelDistributionController.create` | `ADMIN`, `BRANCH_MANAGER`, `DISTRIBUTOR` | — |

### `donation/donor-auth`

Nested mount: `/api/donors` · 5 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| POST | `/api/donors/register` | `donorAuthController.register` | Public | — |
| POST | `/api/donors/login` | `donorAuthController.login` | Public | — |
| POST | `/api/donors/refresh` | `donorAuthController.refresh` | Public | — |
| POST | `/api/donors/logout` | `donorAuthController.logout` | Donor principal | — |
| PATCH | `/api/donors/change-password` | `donorAuthController.changePassword` | Donor principal | — |

### `donation/donors`

Mount: `/api/donors` · 6 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| GET | `/api/donors/me` | `donorController.getMyProfile` | Donor principal | — |
| PATCH | `/api/donors/me` | `donorController.updateMyProfile` | Donor principal | — |
| POST | `/api/donors` | `donorController.adminCreateDonor` | `ADMIN`, `FINANCE_MANAGER` | — |
| GET | `/api/donors` | `donorController.listAllDonors` | `ADMIN`, `FINANCE_MANAGER` | `search`, `page`, `limit` |
| GET | `/api/donors/{donorId}` | `donorController.getDonorById` | `ADMIN`, `FINANCE_MANAGER` | — |
| PATCH | `/api/donors/{donorId}` | `donorController.adminUpdateDonor` | `ADMIN`, `FINANCE_MANAGER` | — |

### `donation/donor-accounts`

Nested mount: `/api/donors` · 7 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| GET | `/api/donors/me/accounts` | `donorAccountController.listMyAccounts` | Donor principal | `status`, `page`, `limit` |
| GET | `/api/donors/me/accounts/{accountId}` | `donorAccountController.getMyAccount` | Donor principal | — |
| POST | `/api/donors/me/accounts` | `donorAccountController.createMyAccount` | Donor principal | — |
| PATCH | `/api/donors/me/accounts/{accountId}` | `donorAccountController.closeMyAccount` | Donor principal | — |
| GET | `/api/donors/{donorId}/accounts` | `donorAccountController.listAccountsForDonor` | `ADMIN`, `FINANCE_MANAGER` | `status`, `page`, `limit` |
| GET | `/api/donors/{donorId}/accounts/{accountId}` | `donorAccountController.getAccountForDonor` | `ADMIN`, `FINANCE_MANAGER` | — |
| PATCH | `/api/donors/{donorId}/accounts/{accountId}` | `donorAccountController.updateDonorAccount` | `ADMIN`, `FINANCE_MANAGER` | — |

### `donation/donations`

Mount: `/api/donations` · 10 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| POST | `/api/donations` | `donationController.create` | Donor principal | — |
| GET | `/api/donations/my-donations` | `donationController.findMyDonations` | Donor principal | `status`, `search`, `page`, `limit` |
| PATCH | `/api/donations/{donationId}/cancel` | `donationController.cancel` | Donor principal | — |
| GET | `/api/donations` | `donationController.findAll` | `ADMIN` | `status`, `search`, `page`, `limit` |
| GET | `/api/donations/donor/{donorId}` | `donationController.findDonorDonationsByAdmin` | `ADMIN` | `status`, `search`, `page`, `limit` |
| GET | `/api/donations/{donationId}` | `donationController.findOne` | Donor principal or `ADMIN` | — |
| GET | `/api/donations/inventory/donations` | `donationController.findInventoryDonations` | `INVENTORY_MANAGER`, `ADMIN` | `status`, `search`, `page`, `limit` |
| GET | `/api/donations/financial/donations` | `donationController.findFinancialDonations` | `FINANCE_MANAGER`, `ADMIN` | `status`, `search`, `page`, `limit` |
| PATCH | `/api/donations/{donationId}/receive/financial` | `donationController.receiveFinancial` | `FINANCE_MANAGER`, `ADMIN` | — |
| PATCH | `/api/donations/{donationId}/receive/inventory` | `donationController.receiveInventory` | `INVENTORY_MANAGER`, `ADMIN` | — |

### `financial/accounts`

Mount: `/api/financial/accounts` · 5 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| GET | `/api/financial/accounts` | `accountController.findAll` | `ADMIN`, `FINANCE_MANAGER` | `search`, `page`, `limit` |
| GET | `/api/financial/accounts/{accountId}` | `accountController.findOne` | `ADMIN`, `FINANCE_MANAGER` | — |
| POST | `/api/financial/accounts` | `accountController.create` | `ADMIN`, `FINANCE_MANAGER` | — |
| PATCH | `/api/financial/accounts/{accountId}` | `accountController.update` | `ADMIN`, `FINANCE_MANAGER` | — |
| DELETE | `/api/financial/accounts/{accountId}` | `accountController.deactivate` | `ADMIN`, `FINANCE_MANAGER` | — |

### `financial/expenses`

Mount: `/api/financial/expenses` · 3 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| GET | `/api/financial/expenses` | `expenseController.findAll` | `ADMIN`, `FINANCE_MANAGER` | `category`, `financialAccountId`, `createdById`, `currency`, `after`, `before`, `sortBy`, `sortOrder`, `page`, `limit` |
| GET | `/api/financial/expenses/{expenseId}` | `expenseController.findOne` | `ADMIN`, `FINANCE_MANAGER` | — |
| POST | `/api/financial/expenses` | `expenseController.create` | `ADMIN`, `FINANCE_MANAGER` | — |

`sortBy` is `createdAt` or `amount`; `sortOrder` is `asc` or `desc`. The defaults are `createdAt` and `desc`.

### `financial/transactions`

Mount: `/api/financial/transactions` · 5 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| GET | `/api/financial/transactions` | `transactionController.findAll` | `ADMIN`, `FINANCE_MANAGER`, `PROJECT_MANAGER` | `transactionType`, `projectFundId`, `search`, `page`, `limit` |
| GET | `/api/financial/transactions/{transactionId}` | `transactionController.findOne` | `ADMIN`, `FINANCE_MANAGER`, `PROJECT_MANAGER` | — |
| POST | `/api/financial/transactions/transfer` | `transactionController.createTransfer` | `ADMIN`, `FINANCE_MANAGER`, `BRANCH_MANAGER` | — |
| POST | `/api/financial/transactions/allocation` | `transactionController.createAllocation` | `ADMIN`, `FINANCE_MANAGER` | — |
| POST | `/api/financial/transactions/adjustment` | `transactionController.createAdjustment` | `ADMIN`, `FINANCE_MANAGER` | — |

Project managers are restricted by service logic to transactions associated with their assigned projects.

### `salaries/contracts`

Nested mount: `/api/salaries/contracts` · 3 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| POST | `/api/salaries/contracts` | `contractController.create` | `ADMIN`, `HR`, `FINANCE_MANAGER` | — |
| GET | `/api/salaries/contracts` | `contractController.findAll` | `ADMIN`, `HR`, `FINANCE_MANAGER` | `userId`, `page`, `limit` |
| GET | `/api/salaries/contracts/{userId}` | `contractController.findActive` | `ADMIN`, `HR`, `FINANCE_MANAGER` | — |

### `salaries/payments`

Nested mount: `/api/salaries/payments` · 5 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| POST | `/api/salaries/payments/generate` | `paymentController.generatePayroll` | `ADMIN`, `HR`, `FINANCE_MANAGER` | — |
| GET | `/api/salaries/payments` | `paymentController.findAll` | `ADMIN`, `HR`, `FINANCE_MANAGER` | `status`, `month`, `year`, `userId`, `page`, `limit` |
| GET | `/api/salaries/payments/{paymentId}` | `paymentController.findOne` | `ADMIN`, `HR`, `FINANCE_MANAGER` | — |
| PATCH | `/api/salaries/payments/{paymentId}` | `paymentController.updatePending` | `ADMIN`, `FINANCE_MANAGER` | — |
| PATCH | `/api/salaries/payments/{paymentId}/pay` | `paymentController.pay` | `ADMIN`, `FINANCE_MANAGER` | — |

### `volunteers`

Mount: `/api/volunteers` · 7 endpoints

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| POST | `/api/volunteers/apply` | `volunteerController.apply` | Public | — |
| PATCH | `/api/volunteers/{volunteerId}/cancel` | `volunteerController.cancel` | Public | — |
| PATCH | `/api/volunteers/{volunteerId}/review` | `volunteerController.review` | `ADMIN`, `HR` | — |
| POST | `/api/volunteers/{volunteerId}/assign` | `volunteerController.assign` | `ADMIN`, `HR`, `PROJECT_MANAGER` | — |
| POST | `/api/volunteers/{volunteerId}/pay-stipend` | `volunteerController.payStipend` | `ADMIN`, `FINANCE_MANAGER` | — |
| GET | `/api/volunteers` | `volunteerController.list` | `ADMIN`, `HR`, `PROJECT_MANAGER` | `status`, `projectId`, `page`, `limit` |
| GET | `/api/volunteers/{volunteerId}` | `volunteerController.getById` | `ADMIN`, `HR`, `PROJECT_MANAGER` | — |

### `audit`

Mount: `/api/audits` · 1 endpoint

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| GET | `/api/audits` | `auditController.findAll` | `ADMIN`, `FINANCE_MANAGER`, `INVENTORY_MANAGER`, `BRANCH_MANAGER`, `PROJECT_MANAGER` | `action`, `entityType`, `userId`, `startDate`, `endDate`, `branchId`, `projectId`, `page`, `limit` |

### Application health

Registered directly in `src/app.ts` · 1 endpoint

| Method | Effective path | Handler | Access | Query parameters |
|---|---|---|---|---|
| GET | `/api/health` | Inline Express handler | Public | — |

## Endpoint Counts by Module

Counts below are based on the endpoint tables in this specification. Module totals are broken down by the same module and submodule structure used above.

| Module | Scope / submodule | Endpoints |
|---|---|---:|
| **auth (12)** | `user-auth` | 5 |
|  | `users` | 7 |
| **family (27)** | `family-auth` | 5 |
|  | `families` | 7 |
|  | `family-members` | 5 |
|  | `family-assessments` | 3 |
|  | `family-requests` | 7 |
| **branches (6)** | `branches` | 6 |
| **catalog (11)** | `categories` | 5 |
|  | `items` | 6 |
| **parcels (5)** | `parcels` | 5 |
| **inventory (12)** | `inventories` | 6 |
|  | `transactions` | 6 |
| **project (23)** | `projects` | 8 |
|  | `monetary-aids` | 5 |
|  | `parcel-aids` | 5 |
|  | `project-funds` | 2 |
|  | `expenses` | 3 |
| **distribution (4)** | `distributions` | 2 |
|  | `monetary-distributions` | 1 |
|  | `parcel-distributions` | 1 |
| **donation (28)** | `donor-auth` | 5 |
|  | `donors` | 6 |
|  | `donor-accounts` | 7 |
|  | `donations` | 10 |
| **financial (13)** | `accounts` | 5 |
|  | `expenses` | 3 |
|  | `transactions` | 5 |
| **salaries (8)** | `contracts` | 3 |
|  | `payments` | 5 |
| **volunteers (7)** | `volunteers` | 7 |
| **audit (1)** | `audit` | 1 |

The mounted module routers provide **157 endpoints**. The application also registers one direct route outside those modules:

| Scope | Endpoints |
|---|---:|
| Application health (`GET /api/health`) | 1 |
| **Total documented endpoints** | **158** |
