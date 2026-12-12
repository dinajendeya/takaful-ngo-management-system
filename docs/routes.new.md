# Takaful NGO Management System - API Routes Specification

Below is the complete route specification based on **what I have actually implemented** in `app.js`, mapped to actual enum `UserRole`, and aligned with the module structure. 

**Base URL:** `/api` 

**UserRole enum:**
```
ADMIN | HR | BRANCH_MANAGER | FIELD_RESEARCHER | INVENTORY_MANAGER | FINANCE_MANAGER | PROJECT_MANAGER | DISTRIBUTOR
```

---

## Module 01: Authentication

**Base URL:** `/api/auth`  
**Mount:** `app.use("/api/auth", authRoutes)`

| Action | Method | Path | Query Parameters | Allowed Users |
|---|---|---|---|---|
| Register Beneficiary | POST | `/api/auth/register/beneficiary` | None | Public |
| Register Donor | POST | `/api/auth/register/donor` | None | Public |
| Login | POST | `/api/auth/login` | None | Public |
| Logout | POST | `/api/auth/logout` | None | Authenticated |
| Refresh Token | POST | `/api/auth/refresh` | None | Authenticated |
| Forgot Password | POST | `/api/auth/forgot-password` | None | Public |
| Reset Password | POST | `/api/auth/reset-password` | None | Public |
| Change Password | PUT | `/api/auth/change-password` | None | Authenticated |
| Get My Profile | GET | `/api/auth/me` | None | Authenticated |
| Update My Profile | PUT | `/api/auth/me` | None | Authenticated |
| Verify Email | POST | `/api/auth/verify-email` | None | Public |
| Resend Verification | POST | `/api/auth/resend-verification` | None | Public |
| Get Session Info | GET | `/api/auth/session` | None | Authenticated |

---

## Module 02: Users

**Base URL:** `/api/users`  
**Mount:** `app.use("/api/users", userRoutes)`

| Action | Method | Path | Query Parameters | Allowed Users |
|---|---|---|---|---|
| Create User | POST | `/api/users` | None | ADMIN, HR |
| Get Users | GET | `/api/users` | `page`, `pageSize`, `search`, `role`, `branchId`, `isActive`, `sortBy`, `sortDirection` | ADMIN, HR |
| Get User | GET | `/api/users/{userId}` | None | ADMIN, HR |
| Update User | PUT | `/api/users/{userId}` | None | ADMIN, HR |
| Activate User | PATCH | `/api/users/{userId}/activate` | None | ADMIN, HR |
| Deactivate User | PATCH | `/api/users/{userId}/deactivate` | None | ADMIN, HR |
| Reset Password | POST | `/api/users/{userId}/reset-password` | None | ADMIN, HR |
| Get User Activity | GET | `/api/users/{userId}/activity` | `page`, `pageSize`, `action`, `dateFrom`, `dateTo` | ADMIN, HR |
| Get Users by Branch | GET | `/api/users/branch/{branchId}` | `page`, `pageSize`, `role` | ADMIN, HR, BRANCH_MANAGER |
| Get User Statistics | GET | `/api/users/statistics` | None | ADMIN, HR |

---

## Module 03: Branches

**Base URL:** `/api/branches`  
**Mount:** `app.use("/api/branches", branchRoutes)`

| Action | Method | Path | Query Parameters | Allowed Users |
|---|---|---|---|---|
| Create Branch | POST | `/api/branches` | None | ADMIN |
| Get Branches | GET | `/api/branches` | `page`, `pageSize`, `search`, `governorate`, `sortBy`, `sortDirection` | ADMIN, HR |
| Get Branch Details | GET | `/api/branches/{branchId}` | None | ADMIN, HR, BRANCH_MANAGER |
| Update Branch | PUT | `/api/branches/{branchId}` | None | ADMIN |
| Deactivate Branch | PATCH | `/api/branches/{branchId}/deactivate` | None | ADMIN |
| Activate Branch | PATCH | `/api/branches/{branchId}/activate` | None | ADMIN |
| Get Branch Statistics | GET | `/api/branches/{branchId}/statistics` | None | ADMIN, BRANCH_MANAGER |

---

## Module 04: Families

**Base URL:** `/families`  
**Mount:** `app.use("/families", familyRoutes)`

| Action | Method | Path | Query Parameters | Allowed Users |
|---|---|---|---|---|
| Create Family | POST | `/families` | None | ADMIN, BRANCH_MANAGER, FIELD_RESEARCHER |
| Get Families | GET | `/families` | `page`, `pageSize`, `search`, `status`, `governorate`, `publicId`, `phone`, `createdBy`, `verifiedBy`, | ADMIN, BRANCH_MANAGER, FIELD_RESEARCHER |
| Get Family Details | GET | `/families/{familyId}` | None | ADMIN, BRANCH_MANAGER, FIELD_RESEARCHER |
| Update Family | PUT | `/families/{familyId}` | None | ADMIN, BRANCH_MANAGER, FIELD_RESEARCHER |
| Verify Family | PATCH | `/families/{familyId}/verify` | None | ADMIN, BRANCH_MANAGER |
| Reject Family | PATCH | `/families/{familyId}/reject` | None | ADMIN, BRANCH_MANAGER |
| Get Family Distribution History | GET | `/families/{familyId}/distributions` | `page`, `pageSize`, `projectId`, `dateFrom`, `dateTo` | ADMIN, BRANCH_MANAGER, FIELD_RESEARCHER |
| Get Family Statistics | GET | `/families/statistics` | `branchId`, `governorate` | ADMIN, BRANCH_MANAGER |
| Get Family Timeline | GET | `/families/{familyId}/timeline` | None | ADMIN, BRANCH_MANAGER, FIELD_RESEARCHER |
| Get Family Assessment History | GET | `/families/{familyId}/assessments` | `page`, `pageSize` | ADMIN, BRANCH_MANAGER, FIELD_RESEARCHER |
| Get Family Members Summary | GET | `/families/{familyId}/members-summary` | None | ADMIN, BRANCH_MANAGER, FIELD_RESEARCHER |
| Export Families | GET | `/families/export` | `format`, `status`, `governorate`, `createdFrom`, `createdTo` | ADMIN, BRANCH_MANAGER |

---

## Module 05: Family Members

**Base URL:** `/families/{familyId}/members` (nested under family routes)

| Action | Method | Path | Query Parameters | Allowed Users |
|---|---|---|---|---|
| Create Family Member | POST | `/families/{familyId}/members` | None | ADMIN, BRANCH_MANAGER, FIELD_RESEARCHER |
| Get Family Members | GET | `/families/{familyId}/members` | `page`, `pageSize`, `search`, `nationalId`, `isHeadOfFamily`, `gender`, `educationLevel`, `employmentStatus`, `hasDisability`, `hasChronicDisease`, `isOrphan`, `sortBy`, `sortDirection` | ADMIN, BRANCH_MANAGER, FIELD_RESEARCHER |
| Get Family Member | GET | `/families/{familyId}/members/{memberId}` | None | ADMIN, BRANCH_MANAGER, FIELD_RESEARCHER |
| Update Family Member | PUT | `/families/{familyId}/members/{memberId}` | None | ADMIN, BRANCH_MANAGER, FIELD_RESEARCHER |
| Delete Family Member | DELETE | `/families/{familyId}/members/{memberId}` | None | ADMIN, BRANCH_MANAGER |
| Set Head Of Family | PATCH | `/families/{familyId}/members/{memberId}/head` | None | ADMIN, BRANCH_MANAGER |
| Get Member Statistics | GET | `/families/{familyId}/members/statistics` | None | ADMIN, BRANCH_MANAGER, FIELD_RESEARCHER |
| Search by National ID | GET | `/families/{familyId}/members/search/national-id` | `nationalId` | ADMIN, BRANCH_MANAGER, FIELD_RESEARCHER |
| Export Family Members | GET | `/families/{familyId}/members/export` | `format` | ADMIN, BRANCH_MANAGER |

---

## Module 06: Family Assessments

**Base URL:** `/families/{familyId}/assessment` (nested under family routes)

| Action | Method | Path | Query Parameters | Allowed Users |
|---|---|---|---|---|
| Create Assessment | POST | `/families/{familyId}/assessment` | None | ADMIN, BRANCH_MANAGER, FIELD_RESEARCHER |
| Get Assessment | GET | `/families/{familyId}/assessment` | None | ADMIN, BRANCH_MANAGER, FIELD_RESEARCHER |
| Update Assessment | PUT | `/families/{familyId}/assessment` | None | ADMIN, BRANCH_MANAGER, FIELD_RESEARCHER |
| Get Assessment History | GET | `/families/{familyId}/assessment/history` | `page`, `pageSize` | ADMIN, BRANCH_MANAGER, FIELD_RESEARCHER |
| Compare Assessments | GET | `/families/{familyId}/assessment/compare` | `assessmentId1`, `assessmentId2` | ADMIN, BRANCH_MANAGER, FIELD_RESEARCHER |

---

## Module 07: Family Requests

**Base URL:** `/family-requests`  
**Mount:** `app.use("/family-requests", familyRequestRoutes)`

| Action | Method | Path | Query Parameters | Allowed Users |
|---|---|---|---|---|
| Create Family Request | POST | `/family-requests` | None | Public / Beneficiary |
| Get My Requests | GET | `/family-requests/my` | `page`, `pageSize`, `status`, `sortBy`, `sortDirection` | Beneficiary |
| Get Request Details | GET | `/family-requests/{requestId}` | None | Beneficiary, BRANCH_MANAGER, ADMIN |
| Cancel Request | PATCH | `/family-requests/{requestId}/cancel` | None | Beneficiary |
| Approve Request | PATCH | `/family-requests/{requestId}/approve` | None | BRANCH_MANAGER, ADMIN |
| Reject Request | PATCH | `/family-requests/{requestId}/reject` | None | BRANCH_MANAGER, ADMIN |
| Get Pending Requests | GET | `/family-requests/pending` | `page`, `pageSize`, `status`, `familyId`, `requestedBy`, `sortBy`, `sortDirection` | BRANCH_MANAGER, ADMIN |
| Get Request Statistics | GET | `/family-requests/statistics` | `branchId`, `dateFrom`, `dateTo` | ADMIN, BRANCH_MANAGER |
| Get Request History | GET | `/family-requests/{requestId}/history` | None | ADMIN, BRANCH_MANAGER |

---

## Module 08: Projects

**Base URL:** `/api/projects`  
**Mount:** `app.use("/api/projects", projectRoutes)`

| Action | Method | Path | Query Parameters | Allowed Users |
|---|---|---|---|---|
| Create Project | POST | `/api/projects` | None | ADMIN, PROJECT_MANAGER |
| Get Projects | GET | `/api/projects` | `page`, `pageSize`, `search`, `status`, `createdBy`, `startDate`, `endDate`, `sortBy`, `sortDirection` | ADMIN, PROJECT_MANAGER, BRANCH_MANAGER, FINANCE_MANAGER |
| Get Project Details | GET | `/api/projects/{projectId}` | None | ADMIN, PROJECT_MANAGER, BRANCH_MANAGER, FINANCE_MANAGER |
| Update Project | PUT | `/api/projects/{projectId}` | None | ADMIN, PROJECT_MANAGER |
| Activate Project | PATCH | `/api/projects/{projectId}/activate` | None | ADMIN, PROJECT_MANAGER |
| Complete Project | PATCH | `/api/projects/{projectId}/complete` | None | ADMIN, PROJECT_MANAGER |
| Cancel Project | PATCH | `/api/projects/{projectId}/cancel` | None | ADMIN, PROJECT_MANAGER |
| Delete Draft Project | DELETE | `/api/projects/{projectId}` | None | ADMIN, PROJECT_MANAGER |
| Get Project Summary | GET | `/api/projects/{projectId}/summary` | None | ADMIN, PROJECT_MANAGER, FINANCE_MANAGER |
| Get Project Statistics | GET | `/api/projects/statistics` | `branchId`, `status`, `dateFrom`, `dateTo` | ADMIN, PROJECT_MANAGER |
| Get Project Timeline | GET | `/api/projects/{projectId}/timeline` | None | ADMIN, PROJECT_MANAGER |
| Export Project Report | GET | `/api/projects/{projectId}/export` | `format` | ADMIN, PROJECT_MANAGER |

---

## Module 09: Project Beneficiaries

**Base URL:** `/api/projects/{projectId}/beneficiaries` (nested under project routes)

| Action | Method | Path | Query Parameters | Allowed Users |
|---|---|---|---|---|
| Generate Beneficiary List | POST | `/api/projects/{projectId}/beneficiaries/generate` | `housingType`, `incomeLessThan`, `isDisplaced`, `isRegisteredInCamp`, `hasElectricity`, `hasInternet`, `hasDisability`, `hasChronicDisease`, `isOrphan`, `educationLevel`, `ageMin`, `ageMax` | ADMIN, PROJECT_MANAGER |
| View Beneficiary List | GET | `/api/projects/{projectId}/beneficiaries` | `page`, `pageSize`, `search`, `sortBy`, `sortDirection` | ADMIN, PROJECT_MANAGER |
| Remove Family From List | DELETE | `/api/projects/{projectId}/beneficiaries/{familyId}` | None | ADMIN, PROJECT_MANAGER |
| Regenerate List | POST | `/api/projects/{projectId}/beneficiaries/regenerate` | None | ADMIN, PROJECT_MANAGER |
| Get Beneficiary Statistics | GET | `/api/projects/{projectId}/beneficiaries/statistics` | None | ADMIN, PROJECT_MANAGER |
| Export Beneficiary List | GET | `/api/projects/{projectId}/beneficiaries/export` | `format` | ADMIN, PROJECT_MANAGER |
| Check Family Eligibility | GET | `/api/projects/{projectId}/beneficiaries/check/{familyId}` | None | ADMIN, PROJECT_MANAGER |

---

## Module 10: Project Funds

**Base URL:** `/api/project-funds`  
**Mount:** `app.use("/api/project-funds", projectFundRoutes)`

| Action | Method | Path | Query Parameters | Allowed Users |
|---|---|---|---|---|
| Create Project Fund | POST | `/api/project-funds` | None | FINANCE_MANAGER, ADMIN |
| Get Project Funds | GET | `/api/project-funds` | `page`, `pageSize`, `projectId`, `sortBy`, `sortDirection` | FINANCE_MANAGER, ADMIN, PROJECT_MANAGER |
| Get Project Fund Details | GET | `/api/project-funds/{fundId}` | None | FINANCE_MANAGER, ADMIN, PROJECT_MANAGER |
| Update Project Fund | PUT | `/api/project-funds/{fundId}` | None | FINANCE_MANAGER, ADMIN |
| Delete Project Fund | DELETE | `/api/project-funds/{fundId}` | None | FINANCE_MANAGER, ADMIN |

---

## Module 11: Project Expenses

**Base URL:** `/api/project-expenses`  
**Mount:** `app.use("/api/project-expenses", projectExpenseRoutes)`

| Action | Method | Path | Query Parameters | Allowed Users |
|---|---|---|---|---|
| Create Project Expense | POST | `/api/project-expenses` | None | FINANCE_MANAGER, PROJECT_MANAGER, ADMIN |
| Get Project Expenses | GET | `/api/project-expenses` | `page`, `pageSize`, `projectId`, `categoryId`, `dateFrom`, `dateTo`, `sortBy`, `sortDirection` | FINANCE_MANAGER, PROJECT_MANAGER, ADMIN |
| Get Project Expense Details | GET | `/api/project-expenses/{expenseId}` | None | FINANCE_MANAGER, PROJECT_MANAGER, ADMIN |
| Update Project Expense | PUT | `/api/project-expenses/{expenseId}` | None | FINANCE_MANAGER, ADMIN |
| Delete Project Expense | DELETE | `/api/project-expenses/{expenseId}` | None | FINANCE_MANAGER, ADMIN |

---

## Module 12: Categories

**Base URL:** `/api/categories`  
**Mount:** `app.use("/api/categories", categoryRoutes)`

| Action | Method | Path | Query Parameters | Allowed Users |
|---|---|---|---|---|
| Create Category | POST | `/api/categories` | None | INVENTORY_MANAGER |
| Get Categories | GET | `/api/categories` | `page`, `pageSize`, `search`, `sortBy`, `sortDirection` | INVENTORY_MANAGER, ADMIN |
| Get Category Details | GET | `/api/categories/{categoryId}` | None | INVENTORY_MANAGER, ADMIN |
| Update Category | PUT | `/api/categories/{categoryId}` | None | INVENTORY_MANAGER |
| Delete Category | DELETE | `/api/categories/{categoryId}` | None | INVENTORY_MANAGER |
| Get Category Items | GET | `/api/categories/{categoryId}/items` | `page`, `pageSize` | INVENTORY_MANAGER, ADMIN |

---

## Module 13: Items

**Base URL:** `/api/items`  
**Mount:** `app.use("/api/items", itemRoutes)`

| Action | Method | Path | Query Parameters | Allowed Users |
|---|---|---|---|---|
| Create Item | POST | `/api/items` | None | INVENTORY_MANAGER |
| Get Items | GET | `/api/items` | `page`, `pageSize`, `search`, `categoryId`, `sortBy`, `sortDirection` | INVENTORY_MANAGER, ADMIN, BRANCH_MANAGER |
| Get Item Details | GET | `/api/items/{itemId}` | None | INVENTORY_MANAGER, ADMIN, BRANCH_MANAGER |
| Update Item | PUT | `/api/items/{itemId}` | None | INVENTORY_MANAGER |
| Delete Item | DELETE | `/api/items/{itemId}` | None | INVENTORY_MANAGER |
| Get Item Stock Across Inventories | GET | `/api/items/{itemId}/stock` | None | INVENTORY_MANAGER, ADMIN |
| Get Item Movement History | GET | `/api/items/{itemId}/movements` | `page`, `pageSize`, `dateFrom`, `dateTo` | INVENTORY_MANAGER, ADMIN |

---

## Module 14: Parcel Templates

**Base URL:** `/api/templates` (⚠️ mounted as `/api/templates`, not `/api/parcels`)  
**Mount:** `app.use("/api/templates", parcelRoutes)`

| Action | Method | Path | Query Parameters | Allowed Users |
|---|---|---|---|---|
| Create Parcel Template | POST | `/api/templates` | None | INVENTORY_MANAGER |
| Get Parcel Templates | GET | `/api/templates` | `page`, `pageSize`, `search`, `sortBy`, `sortDirection` | INVENTORY_MANAGER, ADMIN, BRANCH_MANAGER |
| Get Parcel Details | GET | `/api/templates/{parcelId}` | None | INVENTORY_MANAGER, ADMIN, BRANCH_MANAGER |
| Update Parcel Template | PUT | `/api/templates/{parcelId}` | None | INVENTORY_MANAGER |
| Add Parcel Item | POST | `/api/templates/{parcelId}/items` | None | INVENTORY_MANAGER |
| Remove Parcel Item | DELETE | `/api/templates/{parcelId}/items/{itemId}` | None | INVENTORY_MANAGER |
| Update Parcel Item Quantity | PATCH | `/api/templates/{parcelId}/items/{itemId}` | None | INVENTORY_MANAGER |
| Get Parcel Items | GET | `/api/templates/{parcelId}/items` | None | INVENTORY_MANAGER, ADMIN, BRANCH_MANAGER |
| Get Parcel Usage | GET | `/api/templates/{parcelId}/usage` | `page`, `pageSize` | INVENTORY_MANAGER, ADMIN, BRANCH_MANAGER |

---

## Module 15: Inventories

**Base URL:** `/api/inventories`  
**Mount:** `app.use("/api/inventories", inventoryRoutes)`

| Action | Method | Path | Query Parameters | Allowed Users |
|---|---|---|---|---|
| Create Inventory | POST | `/api/inventories` | None | INVENTORY_MANAGER |
| List Inventories | GET | `/api/inventories` | `page`, `pageSize`, `search`, `inventoryType`, `branchId`, `sortBy`, `sortDirection` | INVENTORY_MANAGER, ADMIN, BRANCH_MANAGER |
| Get Inventory Details | GET | `/api/inventories/{inventoryId}` | None | INVENTORY_MANAGER, ADMIN, BRANCH_MANAGER |
| Update Inventory | PUT | `/api/inventories/{inventoryId}` | None | INVENTORY_MANAGER |
| View Inventory Stock | GET | `/api/inventories/{inventoryId}/stock` | `page`, `pageSize`, `search`, `categoryId`, `sortBy`, `sortDirection` | INVENTORY_MANAGER, ADMIN, BRANCH_MANAGER |
| Get Inventory Summary | GET | `/api/inventories/{inventoryId}/summary` | None | INVENTORY_MANAGER, ADMIN |
| Get Low Stock Items | GET | `/api/inventories/low-stock` | `branchId`, `threshold` | INVENTORY_MANAGER, ADMIN |
| Get Inventory Movement History | GET | `/api/inventories/{inventoryId}/movements` | `page`, `pageSize`, `dateFrom`, `dateTo`, `transactionType` | INVENTORY_MANAGER, ADMIN |
| Export Inventory Report | GET | `/api/inventories/{inventoryId}/export` | `format` | INVENTORY_MANAGER, ADMIN |

---

## Module 16: Inventory Transactions

**Base URL:** `/api/inventory-transactions`  
**Mount:** `app.use("/api/inventory-transactions", inventoryTransactionRoutes)`

| Action | Method | Path | Query Parameters | Allowed Users |
|---|---|---|---|---|
| Create Donation Transaction | POST | `/api/inventory-transactions/donation` | None | INVENTORY_MANAGER |
| Create Transfer Transaction | POST | `/api/inventory-transactions/transfer` | None | INVENTORY_MANAGER |
| Create Project Allocation Transaction | POST | `/api/inventory-transactions/project-allocation` | None | INVENTORY_MANAGER |
| Create Distribution Transaction | POST | `/api/inventory-transactions/distribution` | None | INVENTORY_MANAGER |
| Create Adjustment Transaction | POST | `/api/inventory-transactions/adjustment` | None | INVENTORY_MANAGER |
| Get Transaction | GET | `/api/inventory-transactions/{transactionId}` | None | INVENTORY_MANAGER, ADMIN |
| Get Transactions | GET | `/api/inventory-transactions` | `page`, `pageSize`, `transactionType`, `sourceType`, `destinationType`, `donationId`, `projectId`, `dateFrom`, `dateTo`, `sortBy`, `sortDirection` | INVENTORY_MANAGER, ADMIN |
| Get Transaction Items | GET | `/api/inventory-transactions/{transactionId}/items` | None | INVENTORY_MANAGER, ADMIN |
| Get Transaction Summary | GET | `/api/inventory-transactions/{transactionId}/summary` | None | INVENTORY_MANAGER, ADMIN |
| Get Transaction Statistics | GET | `/api/inventory-transactions/statistics` | `transactionType`, `dateFrom`, `dateTo`, `branchId` | INVENTORY_MANAGER, ADMIN |

---

## Module 17: Distributions

**Base URL:** `/api/distributions`  
**Mount:** `app.use("/api/distributions", distributionRoutes)`

| Action | Method | Path | Query Parameters | Allowed Users |
|---|---|---|---|---|
| Create Distribution | POST | `/api/distributions` | None | ADMIN, BRANCH_MANAGER, DISTRIBUTOR |
| Get Distributions | GET | `/api/distributions` | `page`, `pageSize`, `familyId`, `projectId`, `branchId`, `dateFrom`, `dateTo`, `sortBy`, `sortDirection` | ADMIN, BRANCH_MANAGER, DISTRIBUTOR |
| Get Distribution | GET | `/api/distributions/{distributionId}` | None | ADMIN, BRANCH_MANAGER, DISTRIBUTOR |
| Update Distribution Notes | PATCH | `/api/distributions/{distributionId}/notes` | None | ADMIN, BRANCH_MANAGER, DISTRIBUTOR |
| Get Distribution Statistics | GET | `/api/distributions/statistics` | `branchId`, `projectId`, `dateFrom`, `dateTo` | ADMIN, BRANCH_MANAGER |
| Get Distribution Receipt | GET | `/api/distributions/{distributionId}/receipt` | None | ADMIN, BRANCH_MANAGER, DISTRIBUTOR |
| Export Distributions | GET | `/api/distributions/export` | `format`, `projectId`, `branchId`, `dateFrom`, `dateTo` | ADMIN, BRANCH_MANAGER |

---

## Module 18: Monetary Distributions

**Base URL:** `/api/distributions/monetary`  
**Mount:** `app.use("/api/distributions/monetary", monetaryDistributionRoutes)`

| Action | Method | Path | Query Parameters | Allowed Users |
|---|---|---|---|---|
| Create Monetary Distribution | POST | `/api/distributions/monetary` | None | FINANCE_MANAGER, ADMIN, BRANCH_MANAGER |
| Get Monetary Distributions | GET | `/api/distributions/monetary` | `page`, `pageSize`, `familyId`, `projectId`, `branchId`, `dateFrom`, `dateTo`, `sortBy`, `sortDirection` | FINANCE_MANAGER, ADMIN, BRANCH_MANAGER |
| Get Monetary Distribution | GET | `/api/distributions/monetary/{id}` | None | FINANCE_MANAGER, ADMIN, BRANCH_MANAGER |
| Update Monetary Distribution | PUT | `/api/distributions/monetary/{id}` | None | FINANCE_MANAGER, ADMIN |
| Delete Monetary Distribution | DELETE | `/api/distributions/monetary/{id}` | None | FINANCE_MANAGER, ADMIN |

---

## Module 19: Parcel Distributions

**Base URL:** `/api/distributions/parcels`  
**Mount:** `app.use("/api/distributions/parcels", parcelDistributionRoutes)`

| Action | Method | Path | Query Parameters | Allowed Users |
|---|---|---|---|---|
| Create Parcel Distribution | POST | `/api/distributions/parcels` | None | INVENTORY_MANAGER, ADMIN, BRANCH_MANAGER, DISTRIBUTOR |
| Get Parcel Distributions | GET | `/api/distributions/parcels` | `page`, `pageSize`, `familyId`, `projectId`, `branchId`, `parcelId`, `dateFrom`, `dateTo`, `sortBy`, `sortDirection` | INVENTORY_MANAGER, ADMIN, BRANCH_MANAGER, DISTRIBUTOR |
| Get Parcel Distribution | GET | `/api/distributions/parcels/{id}` | None | INVENTORY_MANAGER, ADMIN, BRANCH_MANAGER, DISTRIBUTOR |
| Update Parcel Distribution | PUT | `/api/distributions/parcels/{id}` | None | INVENTORY_MANAGER, ADMIN, BRANCH_MANAGER |
| Delete Parcel Distribution | DELETE | `/api/distributions/parcels/{id}` | None | INVENTORY_MANAGER, ADMIN |

---

## Module 20: Donors

**Base URL:** `/api/donors`  
**Mount:** `app.use("/api/donors", donorRoutes)`

| Action | Method | Path | Query Parameters | Allowed Users |
|---|---|---|---|---|
| Create Donor | POST | `/api/donors` | None | FINANCE_MANAGER, INVENTORY_MANAGER, ADMIN |
| Get Donors | GET | `/api/donors` | `page`, `pageSize`, `search`, `donorType`, `sortBy`, `sortDirection` | FINANCE_MANAGER, INVENTORY_MANAGER, ADMIN |
| Get Donor Details | GET | `/api/donors/{donorId}` | None | FINANCE_MANAGER, INVENTORY_MANAGER, ADMIN |
| Update Donor | PUT | `/api/donors/{donorId}` | None | FINANCE_MANAGER, INVENTORY_MANAGER |
| Get Donor Donation History | GET | `/api/donors/{donorId}/donations` | `page`, `pageSize`, `status`, `donationType` | FINANCE_MANAGER, INVENTORY_MANAGER, ADMIN |
| Get Donor Statistics | GET | `/api/donors/{donorId}/statistics` | None | FINANCE_MANAGER, INVENTORY_MANAGER, ADMIN |
| Get Top Donors | GET | `/api/donors/top` | `limit`, `dateFrom`, `dateTo` | FINANCE_MANAGER, ADMIN |

---

## Module 21: Donations

**Base URL:** `/api/donations`  
**Mount:** `app.use("/api/donations", donationRoutes)`

| Action | Method | Path | Query Parameters | Allowed Users |
|---|---|---|---|---|
| Create Walk-In Donation | POST | `/api/donations` | None | FINANCE_MANAGER, INVENTORY_MANAGER |
| Get Donations | GET | `/api/donations` | `page`, `pageSize`, `status`, `donorId`, `projectId`, `donationType`, `dateFrom`, `dateTo`, `sortBy`, `sortDirection` | FINANCE_MANAGER, INVENTORY_MANAGER, ADMIN |
| Get Donation Details | GET | `/api/donations/{donationId}` | None | FINANCE_MANAGER, INVENTORY_MANAGER, ADMIN |
| Mark Donation Received | PATCH | `/api/donations/{donationId}/received` | None | FINANCE_MANAGER, INVENTORY_MANAGER |
| Cancel Donation | PATCH | `/api/donations/{donationId}/cancel` | None | FINANCE_MANAGER, INVENTORY_MANAGER, ADMIN |
| Get Donation Summary | GET | `/api/donations/{donationId}/summary` | None | FINANCE_MANAGER, INVENTORY_MANAGER, ADMIN |
| Get Donation Traceability | GET | `/api/donations/{donationId}/traceability` | None | FINANCE_MANAGER, INVENTORY_MANAGER, ADMIN |
| Get Donation Statistics | GET | `/api/donations/statistics` | `donorId`, `projectId`, `donationType`, `dateFrom`, `dateTo` | FINANCE_MANAGER, ADMIN |
| Export Donations | GET | `/api/donations/export` | `format`, `donorId`, `projectId`, `status`, `dateFrom`, `dateTo` | FINANCE_MANAGER, ADMIN |

---

## Module 22: Financial Accounts

**Base URL:** `/api/financial/accounts`  
**Mount:** `app.use("/api/financial/accounts", accountRoutes)`

| Action | Method | Path | Query Parameters | Allowed Users |
|---|---|---|---|---|
| Create Account | POST | `/api/financial/accounts` | None | FINANCE_MANAGER |
| Get Accounts | GET | `/api/financial/accounts` | `page`, `pageSize`, `search`, `sortBy`, `sortDirection` | FINANCE_MANAGER, ADMIN |
| Get Account Details | GET | `/api/financial/accounts/{accountId}` | None | FINANCE_MANAGER, ADMIN |
| Update Account | PUT | `/api/financial/accounts/{accountId}` | None | FINANCE_MANAGER |
| View Balance | GET | `/api/financial/accounts/{accountId}/balance` | None | FINANCE_MANAGER, ADMIN |
| View Transactions | GET | `/api/financial/accounts/{accountId}/transactions` | `page`, `pageSize`, `transactionType`, `dateFrom`, `dateTo`, `sortBy`, `sortDirection` | FINANCE_MANAGER, ADMIN |
| Get Account Summary | GET | `/api/financial/accounts/{accountId}/summary` | None | FINANCE_MANAGER, ADMIN |
| Get Balance History | GET | `/api/financial/accounts/{accountId}/balance-history` | `dateFrom`, `dateTo`, `granularity` | FINANCE_MANAGER, ADMIN |

---

## Module 23: Financial Expenses

**Base URL:** `/api/financial/expenses`  
**Mount:** `app.use("/api/financial/expenses", expenseRoutes)`

| Action | Method | Path | Query Parameters | Allowed Users |
|---|---|---|---|---|
| Create Expense | POST | `/api/financial/expenses` | None | FINANCE_MANAGER |
| Get Expenses | GET | `/api/financial/expenses` | `page`, `pageSize`, `search`, `accountId`, `categoryId`, `dateFrom`, `dateTo`, `sortBy`, `sortDirection` | FINANCE_MANAGER, ADMIN |
| Get Expense Details | GET | `/api/financial/expenses/{expenseId}` | None | FINANCE_MANAGER, ADMIN |
| Update Expense | PUT | `/api/financial/expenses/{expenseId}` | None | FINANCE_MANAGER |
| Delete Expense | DELETE | `/api/financial/expenses/{expenseId}` | None | FINANCE_MANAGER |

---

## Module 24: Financial Transactions

**Base URL:** `/api/financial/transactions`  
**Mount:** `app.use("/api/financial/transactions", transactionRoutes)`

| Action | Method | Path | Query Parameters | Allowed Users |
|---|---|---|---|---|
| Create Donation Transaction | POST | `/api/financial/transactions/donation` | None | FINANCE_MANAGER |
| Create Account Transfer | POST | `/api/financial/transactions/transfer` | None | FINANCE_MANAGER |
| Create Project Allocation | POST | `/api/financial/transactions/project-allocation` | None | FINANCE_MANAGER |
| Create Expense Transaction | POST | `/api/financial/transactions/expense` | None | FINANCE_MANAGER |
| Get Transactions | GET | `/api/financial/transactions` | `page`, `pageSize`, `transactionType`, `sourceType`, `destinationType`, `donationId`, `projectId`, `dateFrom`, `dateTo`, `sortBy`, `sortDirection` | FINANCE_MANAGER, ADMIN |
| Get Transaction | GET | `/api/financial/transactions/{transactionId}` | None | FINANCE_MANAGER, ADMIN |
| Get Transaction Summary | GET | `/api/financial/transactions/{transactionId}/summary` | None | FINANCE_MANAGER, ADMIN |
| Get Transaction Statistics | GET | `/api/financial/transactions/statistics` | `transactionType`, `dateFrom`, `dateTo` | FINANCE_MANAGER, ADMIN |
| Export Transactions | GET | `/api/financial/transactions/export` | `format`, `transactionType`, `dateFrom`, `dateTo` | FINANCE_MANAGER, ADMIN |

---

## Module 25: Salaries

**Base URL:** `/api/salaries`  
**Mount:** `app.use("/api/salaries", salariesRoutes)`

| Action | Method | Path | Query Parameters | Allowed Users |
|---|---|---|---|---|
| Create Salary Record | POST | `/api/salaries` | None | HR, FINANCE_MANAGER, ADMIN |
| Get Salary Records | GET | `/api/salaries` | `page`, `pageSize`, `userId`, `branchId`, `month`, `year`, `status`, `sortBy`, `sortDirection` | HR, FINANCE_MANAGER, ADMIN |
| Get Salary Record | GET | `/api/salaries/{salaryId}` | None | HR, FINANCE_MANAGER, ADMIN |
| Update Salary Record | PUT | `/api/salaries/{salaryId}` | None | HR, FINANCE_MANAGER, ADMIN |
| Delete Salary Record | DELETE | `/api/salaries/{salaryId}` | None | HR, ADMIN |
| Process Salary Payment | PATCH | `/api/salaries/{salaryId}/pay` | None | FINANCE_MANAGER, ADMIN |
| Get Salary Statistics | GET | `/api/salaries/statistics` | `branchId`, `month`, `year` | HR, FINANCE_MANAGER, ADMIN |

---

## Module 26: Volunteers

**Base URL:** `/api/volunteers`  
**Mount:** `app.use("/api/volunteers", volunteerRoutes)`

| Action | Method | Path | Query Parameters | Allowed Users |
|---|---|---|---|---|
| Create Volunteer | POST | `/api/volunteers` | None | HR, ADMIN, BRANCH_MANAGER |
| Get Volunteers | GET | `/api/volunteers` | `page`, `pageSize`, `search`, `branchId`, `status`, `sortBy`, `sortDirection` | HR, ADMIN, BRANCH_MANAGER |
| Get Volunteer Details | GET | `/api/volunteers/{volunteerId}` | None | HR, ADMIN, BRANCH_MANAGER |
| Update Volunteer | PUT | `/api/volunteers/{volunteerId}` | None | HR, ADMIN, BRANCH_MANAGER |
| Delete Volunteer | DELETE | `/api/volunteers/{volunteerId}` | None | HR, ADMIN |
| Activate Volunteer | PATCH | `/api/volunteers/{volunteerId}/activate` | None | HR, ADMIN, BRANCH_MANAGER |
| Deactivate Volunteer | PATCH | `/api/volunteers/{volunteerId}/deactivate` | None | HR, ADMIN, BRANCH_MANAGER |
| Get Volunteer Statistics | GET | `/api/volunteers/statistics` | `branchId` | HR, ADMIN, BRANCH_MANAGER |

---

## Module 27: Health Check

**Base URL:** `/api/health`

| Action | Method | Path | Query Parameters | Allowed Users |
|---|---|---|---|---|
| Health Check | GET | `/api/health` | None | Public |

---

## Summary

| # | Module | Base Path | Endpoints |
|---|---|---|---|
| 01 | Authentication | `/api/auth` | 13 |
| 02 | Users | `/api/users` | 10 |
| 03 | Branches | `/api/branches` | 7 |
| 04 | Families | `/families` | 14 |
| 05 | Family Members | `/families/{familyId}/members` | 9 |
| 06 | Family Assessments | `/families/{familyId}/assessment` | 5 |
| 07 | Family Requests | `/family-requests` | 9 |
| 08 | Projects | `/api/projects` | 12 |
| 09 | Project Beneficiaries | `/api/projects/{projectId}/beneficiaries` | 7 |
| 10 | Project Funds | `/api/project-funds` | 5 |
| 11 | Project Expenses | `/api/project-expenses` | 5 |
| 12 | Categories | `/api/categories` | 6 |
| 13 | Items | `/api/items` | 7 |
| 14 | Parcel Templates | `/api/templates` | 9 |
| 15 | Inventories | `/api/inventories` | 9 |
| 16 | Inventory Transactions | `/api/inventory-transactions` | 10 |
| 17 | Distributions | `/api/distributions` | 7 |
| 18 | Monetary Distributions | `/api/distributions/monetary` | 5 |
| 19 | Parcel Distributions | `/api/distributions/parcels` | 5 |
| 20 | Donors | `/api/donors` | 7 |
| 21 | Donations | `/api/donations` | 9 |
| 22 | Financial Accounts | `/api/financial/accounts` | 8 |
| 23 | Financial Expenses | `/api/financial/expenses` | 5 |
| 24 | Financial Transactions | `/api/financial/transactions` | 9 |
| 25 | Salaries | `/api/salaries` | 7 |
| 26 | Volunteers | `/api/volunteers` | 8 |
| 27 | Health Check | `/api/health` | 1 |

**Total Endpoints:** ~201 (actual implemented routes, excluding reports/analytics/notifications/audit logs)

---

## ⚠️ Critical Notes on Your Current Mounting

Based on your `app.js`, there are **inconsistencies** you should fix:

1. **`/families`** is mounted **without** `/api` prefix. All other modules use `/api`. You should change to `app.use("/api/families", familyRoutes)`.
2. **`/family-requests`** is mounted **without** `/api` prefix. Change to `app.use("/api/family-requests", familyRequestRoutes)`.
3. **Parcel templates** are mounted at `/api/templates` but the module is called "parcels". Either rename the mount to `/api/parcels` or keep as is and document it clearly.
4. **Monetary and Parcel distributions** are nested under `/api/distributions/monetary` and `/api/distributions/parcels` — this is fine, but ensure your distribution router doesn't have a catch-all that conflicts.
5. **`PROJECT_MANAGER`** role exists in your enum but is not referenced in any of the route files you've shown. Make sure you're using it for project-related endpoints.
6. **`DISTRIBUTOR`** role exists but only appears in distribution-related endpoints. Consider whether they need read access to families/beneficiaries for field work.
7. **`HR`** role exists — make sure it's used for user management, salaries, and volunteers (as I've assigned above).