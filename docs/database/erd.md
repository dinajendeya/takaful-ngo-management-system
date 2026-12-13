# Entity Relationship Diagram

Generated from the current [`schema.prisma`](../../prisma/schema.prisma) model relations and `@@map` names. Only declared `@relation` fields are drawn; scalar identifiers without relations are not treated as foreign keys.

```mermaid
erDiagram
    branches o|--o{ users : "branch_id"
    branches ||--o{ families : "branch_id"
    addresses ||--o{ families : "original_address_id"
    addresses ||--o{ families : "current_address_id"
    users ||--o{ families : "created_by"
    users o|--o{ families : "verified_by"
    families ||--o{ family_members : "family_id"
    users ||--o{ family_members : "created_by"
    families ||--o| family_assessments : "family_id"
    users ||--o{ family_assessments : "assessed_by"
    families ||--o{ family_requests : "family_id"
    users o|--o{ family_requests : "reviewed_by"
    users o|--o{ volunteers : "reviewed_by"
    volunteers ||--o{ volunteer_assignments : "volunteer_id"
    projects ||--o{ volunteer_assignments : "project_id"
    users ||--o{ volunteer_assignments : "assigned_by_id"
    categories ||--o{ items : "category_id"
    users ||--o{ parcel_templates : "created_by_id"
    parcel_templates ||--o{ parcel_items : "parcel_template_id"
    items ||--o{ parcel_items : "item_id"
    branches ||--o{ inventories : "branch_id"
    users ||--o{ inventories : "created_by_id"
    inventories ||--o{ inventory_items : "inventory_id"
    items ||--o{ inventory_items : "item_id"
    inventories ||--o{ inventory_parcels : "inventory_id"
    parcel_templates ||--o{ inventory_parcels : "parcel_template_id"
    donations o|--o{ inventory_transactions : "donation_id"
    distributions o|--o{ inventory_transactions : "distribution_id"
    projects o|--o{ inventory_transactions : "project_id"
    inventories o|--o{ inventory_transactions : "source_inventory_id"
    inventories o|--o{ inventory_transactions : "destination_inventory_id"
    users ||--o{ inventory_transactions : "created_by"
    inventory_transactions ||--o{ inventory_transaction_items : "transaction_id"
    items ||--o{ inventory_transaction_items : "item_id"
    inventory_transactions ||--o{ inventory_transaction_parcels : "transaction_id"
    parcel_templates ||--o{ inventory_transaction_parcels : "parcel_template_id"
    users ||--o{ projects : "created_by"
    users o|--o{ projects : "project_manager_id"
    projects ||--o{ project_parcels : "project_id"
    parcel_templates ||--o{ project_parcels : "parcel_template_id"
    project_parcels ||--o{ project_parcel_allocations : "project_parcel_id"
    inventories ||--o{ project_parcel_allocations : "inventory_id"
    projects ||--o{ project_monetary_aids : "project_id"
    project_funds o|--o{ project_monetary_aids : "project_fund_id"
    projects ||--o{ project_funds : "project_id"
    financial_accounts ||--o{ project_funds : "financial_account_id"
    family_received_monetaries o|--o| project_expenses : "family_received_monetary_id"
    volunteers o|--o{ project_expenses : "volunteer_id"
    project_funds ||--o{ project_expenses : "project_fund_id"
    users ||--o{ project_expenses : "created_by"
    branches ||--o{ distributions : "branch_id"
    projects ||--o{ distributions : "project_id"
    users ||--o{ distributions : "distributed_by"
    distributions ||--o{ family_received_parcels : "distribution_id"
    families ||--o{ family_received_parcels : "family_id"
    project_parcel_allocations ||--o{ family_received_parcels : "project_parcel_allocation_id"
    distributions ||--o{ family_received_monetaries : "distribution_id"
    families ||--o{ family_received_monetaries : "family_id"
    project_monetary_aids ||--o{ family_received_monetaries : "project_monetary_aid_id"
    donors ||--o{ donor_accounts : "donor_id"
    donors ||--o{ donations : "donor_id"
    projects o|--o{ donations : "project_id"
    donations ||--o| donation_monetaries : "donation_id"
    donor_accounts ||--o{ donation_monetaries : "donor_account_id"
    donations ||--o{ donation_items : "donation_id"
    items ||--o{ donation_items : "item_id"
    donations ||--o{ donation_parcels : "donation_id"
    parcel_templates ||--o{ donation_parcels : "parcel_template_id"
    financial_accounts o|--o{ financial_transactions : "source_account_id"
    financial_accounts o|--o{ financial_transactions : "destination_account_id"
    expenses o|--o| financial_transactions : "expense_category_id"
    donations o|--o| financial_transactions : "donation_id"
    project_funds o|--o{ financial_transactions : "project_fund_id"
    project_expenses o|--o| financial_transactions : "project_expense_id"
    salary_payments o|--o| financial_transactions : "salary_payment_id"
    users ||--o{ financial_transactions : "created_by"
    financial_accounts ||--o{ expenses : "financial_account_id"
    users ||--o{ expenses : "created_by"
    users ||--o{ user_salaries : "user_id"
    users ||--o{ user_salaries : "created_by"
    user_salaries ||--o{ salary_payments : "user_salary_id"
    financial_accounts o|--o{ salary_payments : "financial_account_id"
    users ||--o{ salary_payments : "created_by"

    branches {
        bigint id PK
    }
    users {
        bigint id PK
        bigint branch_id FK
    }
    audit_logs {
        bigint id PK
        bigint user_id
        bigint entity_id
        bigint branch_id
        bigint project_id
    }
    addresses {
        bigint id PK
    }
    families {
        bigint id PK
        bigint branch_id FK
        bigint original_address_id FK
        bigint current_address_id FK
        bigint created_by FK
        bigint verified_by FK
    }
    family_members {
        bigint id PK
        bigint family_id FK
        bigint created_by FK
    }
    family_assessments {
        bigint id PK
        bigint family_id FK
        bigint assessed_by FK
    }
    family_requests {
        bigint id PK
        bigint family_id FK
        bigint reviewed_by FK
    }
    volunteers {
        bigint id PK
        bigint reviewed_by FK
    }
    volunteer_assignments {
        bigint id PK
        bigint volunteer_id FK
        bigint project_id FK
        bigint assigned_by_id FK
    }
    categories {
        bigint id PK
    }
    items {
        bigint id PK
        bigint category_id FK
    }
    parcel_templates {
        bigint id PK
        bigint created_by_id FK
    }
    parcel_items {
        bigint parcel_template_id PK, FK
        bigint item_id PK, FK
    }
    inventories {
        bigint id PK
        bigint branch_id FK
        bigint created_by_id FK
    }
    inventory_items {
        bigint inventory_id PK, FK
        bigint item_id PK, FK
    }
    inventory_parcels {
        bigint inventory_id PK, FK
        bigint parcel_template_id PK, FK
    }
    inventory_transactions {
        bigint id PK
        bigint donation_id FK
        bigint distribution_id FK
        bigint source_inventory_id FK
        bigint destination_inventory_id FK
        bigint project_id FK
        bigint created_by FK
    }
    inventory_transaction_items {
        bigint transaction_id PK, FK
        bigint item_id PK, FK
    }
    inventory_transaction_parcels {
        bigint transaction_id PK, FK
        bigint parcel_template_id PK, FK
    }
    projects {
        bigint id PK
        bigint created_by FK
        bigint project_manager_id FK
    }
    project_parcels {
        bigint id PK
        bigint project_id FK
        bigint parcel_template_id FK
    }
    project_parcel_allocations {
        bigint id PK
        bigint project_parcel_id FK
        bigint inventory_id FK
    }
    project_monetary_aids {
        bigint id PK
        bigint project_id FK
        bigint project_fund_id FK
    }
    project_funds {
        bigint id PK
        bigint project_id FK
        bigint financial_account_id FK
    }
    project_expenses {
        bigint id PK
        bigint project_fund_id FK
        bigint family_received_monetary_id FK
        bigint volunteer_id FK
        bigint created_by FK
    }
    distributions {
        bigint id PK
        bigint branch_id FK
        bigint project_id FK
        bigint distributed_by FK
    }
    family_received_parcels {
        bigint id PK
        bigint distribution_id FK
        bigint family_id FK
        bigint project_parcel_allocation_id FK
    }
    family_received_monetaries {
        bigint id PK
        bigint distribution_id FK
        bigint family_id FK
        bigint project_monetary_aid_id FK
    }
    donors {
        bigint id PK
    }
    donor_accounts {
        bigint id PK
        bigint donor_id FK
    }
    donations {
        bigint id PK
        bigint donor_id FK
        bigint project_id FK
    }
    donation_monetaries {
        bigint donation_id PK, FK
        bigint donor_account_id FK
    }
    donation_items {
        bigint donation_id PK, FK
        bigint item_id PK, FK
    }
    donation_parcels {
        bigint donation_id PK, FK
        bigint parcel_template_id PK, FK
    }
    financial_accounts {
        bigint id PK
    }
    financial_transactions {
        bigint id PK
        bigint source_account_id FK
        bigint destination_account_id FK
        bigint expense_category_id FK
        bigint donation_id FK
        bigint project_fund_id FK
        bigint project_expense_id FK
        bigint salary_payment_id FK
        bigint created_by FK
    }
    expenses {
        bigint id PK
        bigint financial_account_id FK
        bigint created_by FK
    }
    user_salaries {
        bigint id PK
        bigint user_id FK
        bigint created_by FK
    }
    salary_payments {
        bigint id PK
        bigint user_salary_id FK
        bigint financial_account_id FK
        bigint created_by FK
    }
```

`AUDIT_LOGS.user_id`, `branch_id`, `project_id`, and `entity_id` are stored as scalar identifiers and have no Prisma foreign-key relations.
