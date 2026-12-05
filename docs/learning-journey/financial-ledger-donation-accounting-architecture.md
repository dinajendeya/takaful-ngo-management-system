# Financial Ledger, Donations, Project Funding, and Accounting Architecture

## Why I Wrote This Document

I wrote this document to explain how I arrived at the current financial architecture for my charity management system, what alternatives I considered, why I rejected some of them, and what the current implementation does and does not guarantee.

I do not want this to be a description of tables without the business reasoning behind them. Financial software has to preserve meaning, not merely store amounts. A number called `balance` is not useful unless I can explain what it represents, how it was produced, and how I can reconstruct it later.

This design separates:

- donations and their pledge/receipt lifecycle;
- actual cash held in financial accounts;
- project funding designations;
- financial expenses;
- project expenses;
- inventory and in-kind distributions;
- audit evidence and authorization.

The central decision is that **financial movements are recorded in one operational financial transaction table, while bank and project-fund balances are derived from those records rather than stored as independently mutable totals**.

There is an important qualification: the current `FinancialTransaction` table is an operational transaction ledger. It records a transaction type, amount, currency, account references, and project references. It is **not yet a complete general ledger with a balanced set of debit and credit journal lines for every posting**. I explain that distinction explicitly below so I do not claim the application has formal double-entry accounting when it does not yet implement that layer.

---

# 1. Business Domain Overview

## 1.1 What the Application Does

My application manages a charity's operational work: donors, donations, projects, financial accounts, project funding, expenses, inventory, distributions, families, and staff access.

For the monetary side, I need to answer questions such as:

- Which donations have only been pledged, and which have actually been received?
- Which financial account received the money?
- Which currency does the money use?
- How much actual cash does a financial account currently represent?
- How much of that cash is available for new project allocations?
- How much funding has been designated to a particular project from a particular financial account?
- What project expenses have reduced that project fund and the linked financial account?
- Who performed each operation, and what did the affected records look like before and after it?

Those questions are related, but they are not the same question. In particular, "cash in the bank," "money assigned to a project," and "money spent by a project" must not be collapsed into one balance.

## 1.2 How Donations Arrive

A donor creates a donation record. The donation can contain monetary pledges, item pledges, parcel pledges, or a supported combination of those pledge types.

Creating the donation is not the same as receiving it:

1. The donor submits a pledge.
2. The system records the donation and its pledge details, normally as pending.
3. Staff verify the receipt.
4. For a monetary donation, an authorized finance user selects the receiving financial account. The application validates that the account is active and that its currency matches the donor account currency.
5. In one database transaction, the application marks the pledge received, creates a `FinancialTransaction`, updates the donor-account summary, and records an audit snapshot.
6. If the donation is designated to a project, the transaction is connected to that project's `ProjectFund`.

The financial ledger event is created when the money is received, not merely when the donor expresses an intention to give. A more sophisticated accrual system could recognize an unconditional pledge as a receivable before cash arrives, but the current application does not model pledge receivables.

Inventory donations follow a different path. Receiving donated goods changes inventory and may increase a project's available parcel quantity. Those are inventory movements recorded through `InventoryTransaction`; they are not cash postings in `FinancialTransaction`.

## 1.3 How Projects Are Funded

A project can receive money in two ways:

1. **Project-designated donation:** A donation is associated with a project. When its monetary part is received into a financial account, the financial transaction is classified as `PROJECT_DESIGNATED_DONATION` and linked to the project's fund for that financial account.
2. **Financial allocation:** An authorized finance user allocates some of an account's unallocated funds to a project. The resulting transaction is classified as `ALLOCATION` and linked to the project's fund.

I chose a separate `ProjectFund` association for each `(project, financial account)` pair. One financial account can support many projects, and one project can have funds backed by multiple financial accounts. I do not want an implicit shared project pool: each fund's backing financial account remains identifiable.

An allocation is an earmark in the operational model. It changes how much of a financial account's cash is considered free for new allocations, but it does not mean cash physically left the bank. A project-designated donation is different: receiving it increases actual bank cash and the designated project's fund.

## 1.4 How Expenses Occur

The application has two monetary expense paths:

- **Financial expense:** An expense charged directly to a financial account. The account's available cash decreases.
- **Project expense:** An expense charged to a specific `ProjectFund`. The system verifies that the project fund has enough remaining designated funds and that its linked financial account has enough actual cash. It then records a `PROJECT_EXPENSE` transaction against both the account and project fund.

The project expense is not allowed to spend only according to a project-side number while ignoring the real account. Both constraints must hold:

```text
Project fund remaining amount >= requested project expense
Linked financial account cash balance >= requested project expense
```

In the current implementation, a permitted request posts the project expense directly. There is no separate project-expense request/approval workflow yet. If policy requires a second approver, I should add an explicit approval lifecycle rather than pretending the current create operation is a two-person approval.

## 1.5 How Distributions Occur

The current distribution workflow is primarily for in-kind aid: inventory parcels are distributed to families through distribution records. It is not currently a monetary project-fund payout.

I plan to model family monetary receipts and staff salaries separately in the future. Those operations must be designed as monetary financial postings, not hidden inside the parcel-distribution workflow. A salary record, for example, may describe a staff obligation, while its payment must ultimately be reflected in the financial transaction/journal system.

## 1.6 Operational Flow

```mermaid
flowchart TD
    Donor[Donor] --> Pledge[Donation pledge]
    Pledge -->|Monetary receipt| ReceiveMoney[Finance verifies receipt]
    ReceiveMoney --> FT[FinancialTransaction]
    FT --> Bank[FinancialAccount cash]
    FT -->|Project designated| Fund[ProjectFund]
    Finance[Finance allocation] -->|Earmark; no cash movement| FT
    Fund -->|Project expense| Expense[ProjectExpense]
    Expense -->|PROJECT_EXPENSE transaction| FT
    FT -->|Cash decreases| Bank
    Pledge -->|Goods receipt| InventoryTxn[InventoryTransaction]
    InventoryTxn --> Inventory[Inventory stock]
    InventoryTxn --> ProjectParcel[ProjectParcel availability]
    Inventory --> Distribution[Distribution]
    Distribution --> Beneficiary[Family / beneficiary]
```

The two paths in this diagram must remain distinct:

- monetary receipt, allocation, and expense are financial operations;
- goods receipt, stock adjustment, and parcel distribution are inventory operations.

They can be linked to the same donation or project, but they do not have the same accounting meaning.

---

# 2. Accounting Principles Behind the Design

## 2.1 The Main Account Categories

Traditional accounting classifies accounts into five broad categories:

| Category | Meaning | Charity-system example |
|---|---|---|
| Assets | Resources controlled by the organization | Cash at bank, inventory, receivables |
| Liabilities | Present obligations to other parties | Unpaid supplier invoices, refundable deposits |
| Revenue | Inflows earned or recognized under the accounting policy | Contributions, grants, other income |
| Expenses | Resources consumed to operate or deliver aid | Project supplies, logistics, payroll |
| Equity / net assets | The residual interest after liabilities; for a nonprofit, often described as net assets or fund balances | Unrestricted or donor-restricted net assets |

The application currently models operational financial accounts and transactions. It does not yet have a full chart of accounts covering all five categories, formal receivables/payables, or nonprofit financial statements.

## 2.2 Debit and Credit

Debit and credit describe the two sides of an accounting entry. They do not mean "good" and "bad," nor do they always mean increase and decrease:

| Account type | Debit normally | Credit normally |
|---|---|---|
| Asset | Increases | Decreases |
| Expense | Increases | Decreases |
| Liability | Decreases | Increases |
| Revenue | Decreases | Increases |
| Equity / net assets | Decreases | Increases |

For a properly balanced journal entry:

```text
Total debits = Total credits
```

For example, assuming a cash-basis contribution of $10,000 is recognized when received:

```text
Debit  Cash at Bank                         $10,000
Credit Contribution Revenue / Net Assets   $10,000
```

For a $1,200 project supply purchase paid from the bank:

```text
Debit  Project Expense                      $1,200
Credit Cash at Bank                         $1,200
```

The current `FinancialTransaction` row is **not itself those two journal lines**. It is a typed operational record used to calculate account and project-fund summaries. The examples above explain the accounting interpretation that a future formal journal layer should produce.

## 2.3 Why a Charity Still Needs Accounting Discipline

The charitable purpose of the organization does not reduce the need for financial controls. It increases the need for traceability because the organization is responsible to donors, beneficiaries, regulators, auditors, grant makers, and the public.

Without explicit accounting semantics, the system cannot reliably answer:

- whether money was received or merely pledged;
- whether a project allocation was a cash payment or only an internal designation;
- whether a transaction reduced actual cash;
- whether a restricted contribution was used for its permitted purpose;
- who authorized and recorded a posting;
- how a report total was reconstructed from source records.

Accounting discipline is therefore a set of system invariants, not a feature reserved for large companies.

## 2.4 Real Cash, Reserved Funds, Allocated Funds, and Budgets

These are different concepts:

| Concept | Meaning | Does it change bank cash? |
|---|---|---:|
| Real cash | Money actually held in a financial account | Yes, when received, spent, or transferred |
| Allocated funds | Amount designated to a project fund | No, not by itself |
| Reserved funds | Amount committed or earmarked and unavailable for another use | Usually no immediate cash movement |
| Project budget | Planned spending limit or forecast | No; a budget is not a transaction |
| Project expense | Actual consumption/payment charged to a project | Yes in this implementation, because it posts against the linked account |

An internal project allocation does not magically move money between bank accounts. It is not revenue and is not an expense. It is an earmarking decision. A budget is even less like cash: it is a plan and should not be used as evidence that money has been received.

Donor restrictions also need care. A legal donor restriction is not automatically equivalent to an internal budget or staff allocation. The current project fund provides operational project-level designation; full restricted-fund accounting requires an explicit restriction classification and financial reporting rules.

---

# 3. Evolution of My Architecture

I changed the design several times because each early design made one operation seem easier while making the overall money story harder to trust.

## Version 1: Put the Project Link on the Donation and on a Project Transaction

### How it worked

I considered storing both `Donation.projectId` and a direct project-transaction reference on the donation.

### Why it looked attractive

The donation could point directly to the project, while the project transaction could point directly to the financial event. It seemed convenient to query either relationship.

### Problems

Both references could disagree. A donation might say it belongs to Project A while the linked project transaction belongs to Project B. The database would then contain two competing answers to the same question.

### Why I rejected it

The donation already has `projectId` for its business relationship. I did not need a second pointer to a project aggregate on the donation. The financial posting is linked to its project fund when the donation is actually received.

## Version 2: Treat a Project Transaction as Both Project Balance and Ledger

### How it worked

I considered making a project transaction record represent the project's balance and the individual movement of money from allocation through spending.

### Why it looked attractive

One project-centric record seemed capable of showing both the total and the transaction history.

### Problems

It mixed a balance/account concept with a transaction/event concept. It also blurred the difference between:

- cash held in a bank account;
- funding designated to a project;
- project expenses;
- transactions that move cash between actual accounts.

The name and responsibilities became ambiguous.

### Why I rejected it

An aggregate holding a balance is not the same thing as an immutable event history. I separated the project association (`ProjectFund`) from the transaction record (`FinancialTransaction`).

## Version 3: Rename the Project Aggregate to Project Account

### How it worked

I considered naming the project-side record `ProjectAccount`, treating it as an account-like balance container.

### Why it looked attractive

It resembled a bank account and made a project balance easy to imagine.

### Problems

It could imply that the project held a separate real bank account or that money physically moved into the project. That was not the business process. The project designation is backed by an actual financial account and is not itself a bank account.

### Why I rejected it

I chose `ProjectFund` because the model describes a project-specific pool/designation backed by a financial account. It is a relationship and funding context, not a bank account.

## Version 4: One-to-One Project Fund and Financial Account

### How it worked

I briefly considered a strict one-to-one relationship between a project and a financial account.

### Why it looked attractive

It was simple and seemed to avoid mixing money from different sources.

### Problems

A single bank account may fund many projects, and one project may need funding from more than one bank account. A one-to-one model would either create artificial bank accounts or hide the source of project money.

### Why I rejected it

The final relationship is many project funds to one financial account, with one unique `(projectId, financialAccountId)` pair. A project may have multiple funds, and a financial account may back funds for many projects. This avoids an implicit pooled project balance.

## Version 5: Store Financial and Project Balances as Mutable Columns

### How it worked

I considered storing `balance`, `totalReceived`, `totalSpent`, and project totals directly on account/project records.

### Why it looked attractive

Reading a single row is fast and straightforward.

### Problems

Every write would have to update both a transaction and each aggregate total. A failed or partial update could leave the ledger and the stored balance inconsistent. Concurrent requests could overwrite or double-apply amounts.

### Why I rejected it as the initial source of truth

I chose not to store financial-account or project-fund balances initially. I calculate them from the transaction history. If performance later requires a cached projection, it must be explicitly treated as a rebuildable cache and reconciled against the transaction source.

One existing exception deserves attention: `DonorAccount` has summary fields such as `totalDonated` and `donationCount`. They are updated during receipt and are useful operational summaries, but they are duplicated aggregates and must not be confused with the financial ledger's source of truth. They should be auditable and, if necessary, recalculable from received donations.

## Version 6: Separate Financial Transactions from Project Expenses into Separate Money Ledgers

### How it worked

I considered recording project expenditures only in a project-specific transaction table while using the financial transaction table for organizational money.

### Why it looked attractive

It reflected the different audiences: project managers care about their project, while finance managers care about the bank.

### Problems

The same real expenditure could appear in one ledger but not the other, or be represented differently in each. Reconciling project usage against actual bank cash would become a cross-ledger synchronization problem.

### Why I rejected it

I kept one operational financial transaction record for money movements. `ProjectExpense` remains a project-domain detail, but its actual financial effect is recorded as a `PROJECT_EXPENSE` in `FinancialTransaction`. That transaction refers to both the linked financial account and project fund.

## Version 7: Final Operational Ledger and Project Fund Design

### Final decision

- One `FinancialTransaction` table records monetary movements and funding events.
- `ProjectFund` identifies a project's backing financial account.
- `(projectId, financialAccountId)` is unique.
- Account and project-fund balances are calculated from financial transactions.
- `ProjectExpense` stores the project-specific expense details.
- `FinancialTransaction` records its cash/project-fund effect.
- One project manager is assigned directly to each project; a manager may manage many projects.
- Project managers see only ledger and expense records belonging to projects assigned to them.
- Salary handling and monetary family receipts are deferred to future modules.

This design is the clearest operational design I reached, while still leaving a separate formal journal layer as a future accounting capability.

---

# 4. Single Source of Truth Philosophy

## 4.1 What I Mean by Single Source of Truth

For financial balances, a single source of truth means that one authoritative set of transaction records explains the amount. The system must be able to reconstruct the balance by applying explicit rules to those records.

It does not mean that every business fact belongs in one table. Donations, project funds, expenses, and audit records have different purposes. It means I must not create multiple independently writable copies of the same financial fact.

## 4.2 The Dangerous Design

Consider this design:

```text
FinancialAccount.balance
Project.totalReceived
Project.totalSpent
Donation.totalDonation
ProjectFund.balance
```

If each field can be changed independently, they all become competing authorities. A donation receipt might increment the account but fail to update the project. A retry might update the project twice. A refund might adjust one total and forget another. A concurrent operation might calculate from a stale value.

The system can then report a balance without being able to explain it.

## 4.3 The Chosen Design

The operational source is the financial transaction history. Repository calculation functions use database aggregation (`aggregate` with `_sum.amount`) over transactions classified for the relevant account or project fund.

At a high level:

```text
Financial-account cash
  = received transaction amounts
  - spent transaction amounts

Project-fund available amount
  = project funding credits
  - project expenses

Financial-account amount available for new allocations
  = financial-account cash
  - remaining project-fund balances backed by that account
```

The exact transaction types included in each calculation are part of the accounting rules; changing the enum or calculation requires reviewing the formulas and tests together.

## 4.4 Why This Still Needs Care

Derived values can be expensive to calculate at scale. That is a performance problem, not a reason to silently create another source of truth.

If I later add a cached balance:

1. The transaction history remains authoritative.
2. The cache update must be in the same database transaction as posting.
3. The cache must have a reconciliation/rebuild process.
4. The system must detect and report a discrepancy instead of silently choosing one value.

---

# 5. Final Financial Architecture

## 5.1 Entity Relationship Overview

```mermaid
erDiagram
    DONOR ||--o{ DONATION : makes
    DONOR ||--o{ DONOR_ACCOUNT : owns
    DONATION ||--o| DONATION_MONETARY : may_include
    DONATION ||--o{ DONATION_ITEM : may_include
    DONATION ||--o{ DONATION_PARCEL : may_include
    PROJECT ||--o{ DONATION : may_be_designated_to
    PROJECT ||--o{ PROJECT_FUND : has
    FINANCIAL_ACCOUNT ||--o{ PROJECT_FUND : backs
    PROJECT_FUND ||--o{ FINANCIAL_TRANSACTION : scopes
    FINANCIAL_ACCOUNT ||--o{ FINANCIAL_TRANSACTION : source_or_destination
    PROJECT_FUND ||--o{ PROJECT_EXPENSE : incurs
    PROJECT_EXPENSE ||--o| FINANCIAL_TRANSACTION : posted_as
    DONATION ||--o| FINANCIAL_TRANSACTION : received_as
    PROJECT ||--o{ PROJECT_PARCEL : plans
    PROJECT ||--o{ DISTRIBUTION : receives_activity
    DONATION ||--o{ INVENTORY_TRANSACTION : received_as_goods
```

The diagram describes the current operational relationships. It is not a formal general-ledger chart of accounts.

## 5.2 Donation

### Purpose

`Donation` represents the donor's contribution and its lifecycle. It is the domain record for what was pledged, by whom, and optionally for which project.

### Key data

- donor reference;
- optional project reference;
- overall donation status;
- creation and receipt timestamps;
- optional note;
- related monetary pledge, item pledges, and parcel pledges.

### Business rules

- A donation can be created before it is received.
- A pending pledge is not yet an actual financial-account receipt.
- Monetary receipt requires a matching, active destination account.
- Inventory receipt uses the inventory workflow, not the cash ledger.
- A project-designated monetary donation is connected to the appropriate project fund at receipt time, using the destination financial account.
- A cancelled donation cannot be received; the service reports `The donation has been cancelled`.
- Donors can view their own donation records; they must not be able to use an identifier to view another donor's record.

### Lifecycle

```text
Pledge submitted
      ↓
Pending donation and pledge details
      ├── Financial receipt → financial transaction + account/project impact
      ├── Inventory receipt → inventory transaction + stock/project parcel impact
      └── Cancellation → cancelled status and audit record
```

## 5.3 FinancialAccount

### Purpose

`FinancialAccount` represents a real financial account used to track organizational cash, such as a bank or cash account. Multiple financial accounts may have the same currency.

### Key data

- ID and account name;
- currency;
- active/inactive state;
- description and creation time.

The final design does not store a mutable `balance`, `totalReceived`, or `totalSpent` on this model. Those values are calculated from `FinancialTransaction`.

### Business rules

- A transaction's currency must match the affected account currency.
- Transfers require two distinct active accounts with matching currencies.
- A financial expense must not exceed the account's derived cash balance.
- A project expense must fit both the project-fund-derived amount and the linked account's derived cash.
- Deactivating an account does not erase its history.

## 5.4 FinancialTransaction

### Purpose

`FinancialTransaction` is the central operational financial record. It records the money-related event and connects it to affected financial accounts, donations, project funds, expenses, categories, and the user who created it.

### Key fields

- transaction type;
- amount and currency;
- source and destination financial-account IDs, where applicable;
- optional donation, project-fund, project-expense, and expense-category references;
- notes, creator, and timestamp.

### Current transaction types

- `DONATION`
- `PROJECT_DESIGNATED_DONATION`
- `ALLOCATION`
- `EXPENSE`
- `TRANSFER`
- `PROJECT_EXPENSE`

### Important behavior

`FinancialTransaction` is a typed operational ledger row. The amount is not interpreted only by its sign; transaction type and account references define its effect.

For example:

| Type | Account effect | Project-fund effect |
|---|---|---|
| `DONATION` | Destination account receives cash | None |
| `PROJECT_DESIGNATED_DONATION` | Destination account receives cash | Linked project fund receives designated credit |
| `ALLOCATION` | No actual bank cash decrease in the current balance formula | Linked project fund receives designated credit |
| `EXPENSE` | Source account spends cash | None |
| `TRANSFER` | Source account decreases and destination account increases | None |
| `PROJECT_EXPENSE` | Linked source account spends cash | Linked project fund decreases |

## 5.5 Ledger Entry: What Exists and What Does Not

The `FinancialTransaction` row is the current operational ledger event. There is no separate `LedgerEntry` or `JournalLine` model in the current schema.

This is an important design boundary:

- The table is sufficient for the current application's transaction-type-based cash and project-fund calculations.
- It is not a general-purpose journal capable of representing an arbitrary balanced set of accounts and multiple debit/credit lines.
- The database does not currently enforce `total debits = total credits` for each transaction because debit and credit journal lines are not stored.

If the organization needs formal general-ledger reporting, multiple accounting dimensions, payable/receivable accounting, or audited financial statements, I should add a proper journal layer rather than overloading the operational transaction row.

## 5.6 Project

### Purpose

`Project` represents an aid program or operational initiative. It may have a direct project-manager assignment and project parcel targets.

### Funding relationship

A project has zero or more `ProjectFund` records. A project fund links the project to one financial account. A unique constraint on `(projectId, financialAccountId)` prevents duplicate fund relationships for the same pair.

### Budget relationship

The current schema does not define a monetary project-budget model. `ProjectParcel.targetQuantity` is an operational target, not a money budget. If I add budgets, they must remain plans/limits and must not be treated as received cash or expenses.

## 5.7 ProjectFund

### Purpose

`ProjectFund` represents the project-specific funding relationship backed by a particular financial account. It is not a separate bank account and does not store a mutable balance.

### Relationship

```text
Project A + Financial Account 1 → ProjectFund A1
Project A + Financial Account 2 → ProjectFund A2
Project B + Financial Account 1 → ProjectFund B1
```

The same financial account can fund many projects. A project can be funded from more than one financial account. There is no implicit global project pool.

### Calculated amount

For the current operational rules:

```text
ProjectFund available
  = ALLOCATION credits
  + PROJECT_DESIGNATED_DONATION credits
  - PROJECT_EXPENSE amounts
```

The total is derived from financial transactions.

## 5.8 ProjectExpense

### Purpose

`ProjectExpense` stores project-specific expense detail: its project fund, category, amount, description, creator, and time.

### Accounting/operational impact

Posting a project expense creates a related `PROJECT_EXPENSE` financial transaction. The financial account's cash and the project's derived available fund both decrease by the amount.

The two records have intentionally different responsibilities:

- `ProjectExpense` describes why and how the project incurred the cost.
- `FinancialTransaction` records the money movement and account/fund impact.

The service must keep the linked project fund consistent between them. The current relational schema does not by itself guarantee that the `ProjectExpense.projectFundId` matches the fund named by its related transaction, so the service's atomic workflow and tests are important integrity controls.

## 5.9 How the Models Work Together

```mermaid
sequenceDiagram
    participant Donor
    participant API
    participant Donation as Donation Service
    participant DB as Database transaction
    participant Ledger as FinancialTransaction
    participant Fund as ProjectFund
    participant Audit as AuditLog

    Donor->>API: Submit monetary pledge
    API->>Donation: Create pending Donation
    Donation->>DB: Store Donation + DonationMonetary
    Note over DB: No bank cash posting yet
    Donor->>API: Finance marks pledge received
    API->>Donation: Receive donation into account
    Donation->>DB: Lock/validate destination account
    Donation->>Ledger: Create DONATION or PROJECT_DESIGNATED_DONATION
    opt Project-designated
        Donation->>Fund: Find/upsert (projectId, financialAccountId)
        Ledger->>Fund: Link transaction to project fund
    end
    Donation->>DB: Mark pledge received and update donor summary
    Donation->>Audit: Store old/new snapshots
    Note over DB,Audit: Commit all changes atomically or roll all back
```

---

# 6. Why Financial Transactions Became the Core

I made `FinancialTransaction` the center of the operational financial workflow because the system needs one reliable place to record the monetary event, regardless of whether it came from a donation, an allocation, a transfer, or an expense.

## 6.1 Every Monetary Event Needs a Record

Examples:

- **Donation received:** records the destination account, donation, amount, and currency.
- **Project-designated donation:** records the same cash receipt and links it to a project fund.
- **Project allocation:** records a funding designation to a project fund without treating it as cash leaving the account.
- **Financial expense:** records an account's cash outflow and expense category.
- **Project expense:** records the project expense's cash and project-fund effects.
- **Transfer:** records both the source and destination accounts for an internal movement.
- **Correction, adjustment, or reversal:** these are important future capabilities, but the current enum and posting workflow do not yet implement them.

## 6.2 Why One Operational Ledger Helps

Having one transaction table for monetary events supports:

- a chronological transaction history;
- consistent account and project-fund calculations;
- links back to the originating donation or expense;
- a record of the user who posted the operation;
- audit snapshots of related entities;
- reports that do not need to reconcile separate money ledgers.

It also makes authorization easier to reason about. Finance roles can view the organization-wide ledger, while project managers can receive filtered transaction results restricted to their assigned projects.

## 6.3 ACID Posting

A posting may update multiple records. For example, receiving a monetary donation can:

1. change the donation monetary pledge status;
2. create a financial transaction;
3. create or find a project fund;
4. update a donor-account summary;
5. write an audit log.

These operations belong in one database transaction. If a later step fails, the earlier writes must roll back. Account and project-fund row locks are used around sensitive posting paths to serialize competing operations and reduce overspending/race conditions.

The operational record and audit snapshot must commit together. An audit failure must not leave the money posting committed without its required audit evidence.

---

# 7. Ledger Design and Accuracy

## 7.1 Operational Ledger Rules

The current operational financial ledger follows these rules:

1. Create a transaction only through a validated business operation.
2. Validate its amount, currency, account state, and required relationships before posting.
3. Use a single database transaction for all related business writes and audit writes.
4. Record the actor and timestamp.
5. Derive account and project-fund balances using explicit transaction-type inclusion rules.
6. Do not delete transaction history to correct a mistake.

## 7.2 Debit and Credit Generation

The current system does not generate stored debit/credit journal lines. Its source/destination account references and transaction type act as an operational description of the movement.

For a future formal journal, each event should produce balanced entries according to a chart of accounts. Example:

| Operational event | Debit | Credit |
|---|---|---|
| Cash donation received | Cash/bank asset | Contribution revenue or restricted net assets |
| Direct financial expense paid | Expense account | Cash/bank asset |
| Project expense paid | Project expense account/dimension | Cash/bank asset |
| Internal allocation only | Usually no cash journal entry; possibly a fund-balance reclassification if formal fund accounting requires it | Corresponding fund-balance classification |
| Bank-to-bank transfer in the same currency | Destination cash/bank asset | Source cash/bank asset |

The exact debit/credit accounts depend on the organization's accounting policy and chart of accounts. A project allocation should not be misrepresented as a cash expense merely to make a project balance decrease.

## 7.3 Why Ledger History Should Not Be Edited

Changing an old financial transaction rewrites history. The resulting balance may be correct while the explanation of how it got there becomes false.

The preferred correction pattern is:

1. retain the original transaction;
2. create a linked reversing or correcting event;
3. record the reason, actor, approver if required, and original transaction reference;
4. post the replacement transaction if necessary;
5. audit the full before/after state.

The current schema does not yet define reversal links or correction transaction types. Those are future requirements, not existing features.

## 7.4 Deletion, Voiding, and Reversal

- **Deleting** removes the evidence and should not be the normal way to correct a posted financial event.
- **Voiding** can be a controlled status if the accounting policy explicitly permits it and if the original remains visible.
- **Reversing** creates a compensating record with a link to the original and a reason.

For financial records, I prefer a reversal/correction event over destructive deletion. Database permissions and application rules should make posted transaction history append-only wherever practical.

## 7.5 Historical Reconstruction

If transaction rows are retained and their semantics are stable, the system can recalculate balances at a point in time:

```text
Balance at date T
  = sum of qualifying credits dated on/before T
  - sum of qualifying debits dated on/before T
```

Historical reconstruction also needs a policy for transaction effective date versus database creation time, late-posted events, and reversals. The current schema has `createdAt` but does not yet provide a distinct accounting/effective date.

---

# 8. Balance Calculation Strategy

## 8.1 Financial-Account Cash

The current account repository calculates:

```text
Total received =
  DONATION destination amounts
  + PROJECT_DESIGNATED_DONATION destination amounts
  + TRANSFER destination amounts

Total spent =
  EXPENSE source amounts
  + PROJECT_EXPENSE source amounts
  + TRANSFER source amounts

Cash balance = total received - total spent
```

An `ALLOCATION` is intentionally not included as bank cash spent. It does not mean cash left the financial account.

## 8.2 Project-Fund Available Amount

The current project-fund repository calculates:

```text
ProjectFund available =
  ALLOCATION amounts linked to this fund
  + PROJECT_DESIGNATED_DONATION amounts linked to this fund
  - PROJECT_EXPENSE amounts linked to this fund
```

This represents the operational project amount still available from the associated financial account, not another bank balance.

## 8.3 Unallocated Cash

The current account calculation uses:

```text
Available for new allocation =
  financial-account cash balance
  - sum of outstanding project-fund balances backed by that account
```

This avoids counting the same cash as both freely allocatable and already designated to a project.

## 8.4 Stored Versus Derived

| Strategy | Advantage | Risk |
|---|---|---|
| Store mutable balances | Fast simple reads | Every posting must update every summary correctly; concurrency and partial failures can cause drift |
| Derive from transactions | Reconstructable and one authoritative history | More aggregation work; may need indexes/materialized views at scale |
| Cache derived balances | Faster reads while retaining a source | Requires atomic updates, reconciliation, and rebuild procedures |

I selected derived balances for the initial architecture because the ledger is the financial evidence, and avoiding duplicated mutable totals reduces synchronization risk.

## 8.5 Concurrency and Consistency

Derived calculations alone do not prevent two concurrent expenses from both observing the same available amount. That is why transaction posting also needs database-level coordination:

- lock the affected financial account;
- lock the project fund where applicable;
- recalculate the available amounts inside the transaction;
- validate the requested amount;
- write all effects and audit snapshots before commit.

The lock order should be consistent across code paths to limit deadlocks. Integration tests should cover concurrent postings, not only sequential examples.

---

# 9. Project Funding Model

## 9.1 Funding Is Not Spending

An allocation is not cash spending:

```text
Financial account cash before allocation:  $10,000
Allocation to Project A:                    $4,000
Financial account cash after allocation:    $10,000
Project A fund available:                    $4,000
Unallocated amount available for new projects: $6,000
```

The bank still holds $10,000. The system now treats $4,000 as designated and $6,000 as not yet allocated. The project cannot spend more than its $4,000 fund, and the account cannot support expenses exceeding its actual cash.

## 9.2 Project-Designated Donation

Suppose a donor gives $2,000 specifically for Project A and finance receives it into Financial Account 1:

```text
Financial Account 1 cash increases by $2,000.
Project A / Financial Account 1 fund increases by $2,000.
```

Unlike an internal allocation, this is a real receipt of cash. The same transaction contributes to both the bank-account calculation and project-fund calculation, but it remains one originating transaction record.

## 9.3 Keep the Concepts Separate

| Measure | Example after $10,000 receipt and $4,000 allocation |
|---|---:|
| Actual bank cash | $10,000 |
| Project A designated fund | $4,000 |
| Unallocated cash | $6,000 |
| Project A budget (if planned at $5,000) | $5,000 planned; not a cash fact |

The amount "reserved" for a project is an internal availability constraint. It should not be presented as a liability unless the organization has an actual obligation under its accounting policy.

---

# 10. Expense Processing

## 10.1 Current Project Expense Flow

```text
Authorized expense creation request
        ↓
Validate project fund and requester scope
        ↓
Lock linked financial account, project, and project fund
        ↓
Calculate project-fund availability and bank cash
        ↓
Reject if either amount is insufficient
        ↓
Create ProjectExpense
        ↓
Create PROJECT_EXPENSE FinancialTransaction
        ↓
Recalculate affected derived values
        ↓
Write whole-object audit snapshots
        ↓
Commit atomically
```

The current service does not have a separate approval stage. Project managers can create expenses for their assigned projects; finance managers and admins can also create them. The operation records the expense and its financial transaction in one transaction.

## 10.2 If Approval Becomes Required

If policy requires approval, I should introduce a state transition such as:

```text
DRAFT → SUBMITTED → APPROVED → POSTED
                    ↘ REJECTED
```

The financial transaction should be created only at the approved posting point, not at draft submission. The approver must be distinct from the requester if the separation-of-duties policy requires it. The audit log should record each transition and the acting user.

## 10.3 Direct Financial Expense

A direct financial expense has no project fund. It is posted against a source financial account and an expense category. It decreases that account's derived cash and should be audited with the account and transaction before/after context.

## 10.4 Distribution Is Not a Project Monetary Expense

An in-kind distribution reduces inventory, not the project's monetary fund in the current design. A future payroll or family cash-benefit operation is monetary and must use an appropriate financial posting; it should not be represented as an inventory distribution.

---

# 11. Audit Trail Design

## 11.1 Why I Need Audit Logs

The transaction history answers, "What financial event was recorded?" The audit log answers, "Who performed the operation, and what did the affected business objects look like before and after?"

These are complementary:

- the transaction is the operational event;
- the audit log is evidence of the state transition and actor.

## 11.2 What Gets Captured

For important posting operations, the audit snapshot should include whole affected objects, not a vague message:

- donation and pledge status;
- donor account summary when receipt affects it;
- destination/source financial account context and calculated totals;
- project fund and calculated totals;
- project expense details;
- inventory and project-parcel state for in-kind receipt;
- created financial or inventory transaction;
- old values and new values.

For a newly created transaction, its old snapshot is `null`; its new snapshot is the created transaction with meaningful relations where appropriate.

## 11.3 Atomicity

The audit log is written inside the same database transaction as the business posting. If posting rolls back, the audit row rolls back. If audit creation fails, the posting should not commit without the required audit record.

## 11.4 Deletion and Compliance

Deleting financial or audit records destroys evidence. The application should prefer reversals and status transitions over deletion. Audit retention, access, tamper resistance, and export procedures must also be considered for production compliance.

The current audit implementation stores JSON snapshots and removes selected credential fields before persistence. That helps avoid leaking secrets into the audit log, but production systems may need field-level redaction, retention policies, and database-level protection against audit alteration.

---

# 12. RBAC Architecture

Authorization has two layers:

1. **Role/principal authorization:** Is this kind of actor allowed to reach this operation?
2. **Object-level authorization:** Is this actor allowed to access this particular project, donation, account, or record?

A role check alone is not enough for project managers or donors. A project manager must be restricted to assigned projects, and a donor must be restricted to their own donations.

## 12.1 Admin

**Can view:** organization-wide financial accounts, financial transactions, donations, projects, expenses, inventory and audit-relevant data allowed by admin routes.

**Can create/modify:** broad administrative records, financial transactions, financial and project expenses, project setup, and donor/project operations.

**Can approve:** receipt/posting operations permitted to admin by the relevant service.

**Must never:** bypass audit, rewrite posted history without an explicit correction process, or use raw deletion as financial correction.

**Reasoning:** Admin requires broad operational control, but broad access is not permission to compromise financial integrity.

## 12.2 Finance Manager

**Can view:** financial accounts, the financial transaction ledger, financial expenses, donor operations, project funds, and project expenses within the routes allowed to finance.

**Can create/modify:** financial accounts, financial transactions such as allocations/transfers/expenses, financial expense records, donor records, and project expenses where allowed.

**Can approve/post:** monetary donations into financial accounts and perform finance posting operations.

**Must never:** alter immutable financial history without a correction record or access donor authentication secrets.

**Reasoning:** Finance owns cash control and reconciliation. Its access is broad across the financial ledger but does not automatically grant unrelated inventory or family-management privileges.

## 12.3 Project Manager

**Can view:** funds, financial transactions, project expenses, and project parcels for projects assigned directly to that manager.

**Can create/modify:** project expenses for assigned project funds, subject to balance checks. Project-specific parcel detail can be viewed only for assigned projects.

**Can approve:** current behavior allows permitted project expense posting; there is not yet a separate approval workflow.

**Must never:** view another project's ledger, use an identifier to retrieve another project's expense/fund, manage the organization's complete bank ledger, or create financial-account transfers/allocations unless explicitly granted in a future policy.

**Reasoning:** The `Project.projectManagerId` relation supports one manager per project and one manager across many projects. Service/repository filters must enforce the same project ownership rule for lists and individual IDs.

## 12.4 Distributor

**Can view:** distributions and the project-parcel data needed for distribution work, subject to branch/project service scoping.

**Can create:** distribution records through distribution routes.

**Can modify:** only operations explicitly provided by distribution workflows.

**Can approve:** no financial posting approval is implied by distributor access.

**Must never:** view the organization-wide financial ledger, change financial-account balances, or post project expenses merely because they participate in aid delivery.

**Reasoning:** The distributor needs to record delivery to beneficiaries, not control money.

## 12.5 Inventory Manager

**Can view:** inventory records, stock, inventory transactions, inventory-related donations, and project-parcel information needed for inventory receipt.

**Can create/modify:** inventory records and inventory transactions through inventory workflows.

**Can approve/receive:** inventory donations.

**Must never:** post financial transactions or view bank-wide financial data without a separate finance authorization.

**Reasoning:** Inventory custody and cash custody are separate control responsibilities.

## 12.6 Branch Manager

**Can view:** branch-scoped families, distributions, and relevant project operations.

**Can create/modify:** projects and distributions where the routes permit, generally constrained by branch context.

**Can approve:** family requests and branch operations allowed by the application.

**Must never:** access the complete financial ledger merely because they manage a branch.

**Reasoning:** Branch management needs local operational control, not organization-wide cash control. Branch checks must be enforced in services, not assumed from the route.

## 12.7 Field Researcher

**Can view/create/modify:** family assessment and field-research data only as granted by the relevant family workflows.

**Can approve:** no financial approval is implied.

**Must never:** access financial accounts, financial transactions, or other donors' data unless a separate requirement and permission are introduced.

**Reasoning:** Field research collects beneficiary information; it does not establish financial authority.

## 12.8 Donor

Donors use the `DONOR` principal type rather than a staff `UserRole`.

**Can view:** their own donor profile, accounts, and donations.

**Can create:** donations and related pledges through the donor portal.

**Can modify/cancel:** their own profile or eligible pending donations according to the donor workflow.

**Can approve:** no internal receipt or financial posting; staff verify receipt.

**Must never:** view another donor's donation, the organization's financial accounts, internal transaction ledger, project expenses, or audit snapshots.

**Reasoning:** An authenticated donor identity is not authorization over the organization's books. Object-level ownership must be checked using the donation's `donorId`.

## 12.9 Beneficiary / Family Principal

Families are authenticated principals distinct from staff roles and donors. They can access their own permitted family functions, such as profile/requests, but do not receive financial-ledger access from being beneficiaries. A future family monetary-receipt feature needs a carefully scoped recipient view and a separate financial posting workflow.

---

# 13. Database Normalization Analysis

## 13.1 First Normal Form (1NF)

1NF requires atomic values and no repeating groups inside a row.

The design uses separate rows for:

- donation items;
- donation parcels;
- inventory transaction items and parcels;
- project parcels;
- financial transactions.

For example, a donation does not store a comma-separated list of item IDs in one column. Each pledged item is a row related to the donation.

Audit snapshots are JSON because they preserve historical object snapshots. They are intentionally denormalized evidence, not the source for live business queries.

## 13.2 Second Normal Form (2NF)

2NF requires that non-key attributes depend on the whole key.

`ProjectParcel` uses the composite key `(projectId, parcelTemplateId)`. Its target and available quantities describe that exact parcel template in that exact project; they do not depend on only one half of the key.

`InventoryItem`, `InventoryParcel`, `DonationItem`, `DonationParcel`, and transaction item/parcel tables similarly use composite keys or references appropriate to the relationship.

## 13.3 Third Normal Form (3NF)

3NF removes dependencies where a non-key field depends on another non-key field instead of the row key.

Examples:

- donor contact details live on `Donor`, not duplicated on each donation;
- financial-account currency lives on `FinancialAccount`, while a transaction records the currency used for that historical operation;
- project details live on `Project`, not copied into every project expense;
- project expense category and amount live on `ProjectExpense`, while the linked financial transaction records the financial posting.

Some historical snapshots intentionally duplicate data so the audit still describes the state at the time of change even if current data changes later.

## 13.4 Boyce-Codd Normal Form (BCNF)

BCNF requires every determinant to be a candidate key. The schema supports this with constraints such as:

- unique `(projectId, financialAccountId)` on `ProjectFund`;
- unique `(donorId, currency)` on `DonorAccount`;
- unique donation-to-financial-transaction relationship where one donation receipt creates at most one financial transaction;
- unique project expense-to-financial-transaction relationship where the schema expresses one posting per expense.

The database constraints should reflect actual business uniqueness, not convenience. Multiple financial accounts with the same currency are valid; currency is not globally unique.

## 13.5 Denormalization That Is Acceptable

Some duplication is defensible when it has a clear purpose:

- `FinancialTransaction.currency` preserves the currency used by that event even though the account also has a currency.
- Audit JSON captures point-in-time state.
- `DonorAccount.totalDonated` and `donationCount` are summary values maintained for operational convenience, but they are not the source of truth for the bank ledger.
- A future read model/materialized view may cache totals if it can be rebuilt and reconciled.

## 13.6 Performance Tradeoffs

Derived totals may require indexed aggregate queries. I can improve performance with:

- indexes on transaction type, account IDs, fund IDs, and timestamps;
- query plans and workload measurement;
- materialized views or cached projections;
- pagination and restricted relation includes.

Any cache must remain subordinate to transaction history. A fast incorrect balance is worse than a slower correct balance.

---

# 14. Architectural Lessons Learned

## Mistakes I Almost Made

### Storing balances everywhere

This would have created multiple copies of the same fact. Every receipt, transfer, expense, allocation, refund, and correction would need to update every copy correctly. One missed update would make the system disagree with itself.

### Mixing budgeting with accounting

A planned $5,000 project budget does not mean the project received $5,000. A budget is a plan; a transaction is evidence of an event. They need different models and reports.

### Treating project allocation as cash leaving the bank

An allocation is an earmark. If I subtract it from actual cash, I report less cash than the bank holds. If I do not subtract it from available-to-allocate funds, I can promise the same money to multiple projects. I need separate calculated measures for cash and unallocated cash.

### Duplicating project and donation relationships

Adding redundant project references in several records allows relationships to disagree. Each fact should have one authoritative relationship, with the financial transaction linked to the appropriate fund.

### Creating multiple money ledgers

Separate bank and project transaction ledgers would force the application to synchronize two accounts of the same expense. One could succeed while the other failed. Keeping a single operational financial transaction history reduces that risk.

### Calling the project fund a bank account

That name would imply physical custody or a separate bank balance that does not exist. `ProjectFund` better communicates designation and backing relationship.

### Mutating or deleting ledger history

Editing a posted row destroys the original story. Deletion destroys evidence. Corrections should be traceable compensating entries.

### Omitting audit snapshots

An audit message like "updated successfully" cannot show which account or project total changed. Whole-object before/after snapshots make the state transition reviewable.

### Assuming a role check is enough

A project manager role does not mean access to every project. Donor login does not mean access to every donation. Object-level ownership checks are necessary.

### Calling an operational transaction ledger full double-entry accounting

The current table gives the application a deterministic operational cash/fund model, but it does not store balanced debit and credit journal lines. Calling it a complete general ledger would overstate what has been built and could mislead future reporting.

---

# 15. Complete End-to-End Example

This scenario begins with $10,000 received into a USD financial account. It includes a $4,000 project allocation, two project expenses, a refund, and an adjustment.

The first three posting types exist in the current model. Refund and adjustment types do **not** currently exist in the transaction enum or posting service, so I label those steps as proposed future behavior.

## 15.1 Starting State

```text
Financial Account A (USD) cash: $0
Project A / Account A fund:     $0
Unallocated cash:               $0
```

## 15.2 Donation of $10,000 Received

The donor creates a pending donation. Finance receives it into Account A.

Operational transaction:

| Type | Amount | Destination | Project fund |
|---|---:|---|---|
| `DONATION` | $10,000 | Account A | None |

Result:

```text
Account A cash:    $10,000
Project A fund:         $0
Unallocated cash:  $10,000
```

Conceptual journal if using cash-basis contribution recognition:

```text
Dr Cash at Bank                         $10,000
Cr Contribution Revenue / Net Assets   $10,000
```

The current application records the operational transaction, not these journal lines.

## 15.3 Allocate $4,000 to Project A

Operational transaction:

| Type | Amount | Source account reference | Project fund |
|---|---:|---|---|
| `ALLOCATION` | $4,000 | Account A | Project A / Account A |

Result:

```text
Account A cash:     $10,000  (unchanged)
Project A fund:      $4,000
Unallocated cash:    $6,000
```

This is earmarking. It is not a $4,000 bank withdrawal and not a $4,000 expense.

## 15.4 Project Expense of $1,200

The service verifies that Project A has at least $1,200 available and Account A has at least $1,200 cash. It creates a `ProjectExpense` and linked `PROJECT_EXPENSE` transaction.

Result:

```text
Account A cash:      $8,800
Project A fund:      $2,800
Unallocated cash:    $6,000
```

Conceptual journal:

```text
Dr Project A Expense                    $1,200
Cr Cash at Bank                         $1,200
```

## 15.5 Project Expense of $500

Result:

```text
Account A cash:      $8,300
Project A fund:      $2,300
Unallocated cash:    $6,000
```

The unallocated amount remains $6,000 because project cash and project-designated availability both decreased by the same $500.

## 15.6 Refund of $200

This is a future capability. It must not edit or delete the original $500 or $1,200 expense.

Recommended future behavior:

- create a refund/reversal record linked to the original project expense and original financial transaction;
- credit Account A by $200;
- restore $200 to Project A's available fund if the refund belongs to that project expense;
- audit the returned cash, fund change, refund source, actor, and reason.

Result after a correct project-expense refund:

```text
Account A cash:      $8,500
Project A fund:      $2,500
Unallocated cash:    $6,000
```

A formal journal might be:

```text
Dr Cash at Bank                         $200
Cr Project Expense (expense reduction) $200
```

The exact classification depends on the organization's accounting policy.

## 15.7 Positive $100 Bank Reconciliation Adjustment

This is also a future capability. Assume a documented bank reconciliation identifies $100 of cash that exists in the statement but was omitted from the system. The correction must have a reason and an offset account; it must not be an unexplained balance edit.

Conceptual journal:

```text
Dr Cash at Bank                         $100
Cr Identified Adjustment / Clearing    $100
```

Assuming it is not project-designated:

```text
Account A cash:      $8,600
Project A fund:      $2,500
Unallocated cash:    $6,100
```

The future transaction should include the statement/reconciliation reference and an appropriate approval control. The current schema does not support this adjustment type.

## 15.8 Summary of the Example

| Event | Account A cash | Project A fund | Unallocated |
|---|---:|---:|---:|
| Opening | $0 | $0 | $0 |
| $10,000 donation received | $10,000 | $0 | $10,000 |
| $4,000 allocation | $10,000 | $4,000 | $6,000 |
| $1,200 project expense | $8,800 | $2,800 | $6,000 |
| $500 project expense | $8,300 | $2,300 | $6,000 |
| $200 project refund (future) | $8,500 | $2,500 | $6,000 |
| $100 cash adjustment (future) | $8,600 | $2,500 | $6,100 |

This example shows why cash, project funding, spending, refunds, and adjustments must be distinct events with explicit rules.

---

# 16. Future Scalability Considerations

## 16.1 Multiple Currencies

The application currently validates `ILS`, `USD`, and `JOD` in relevant request schemas. Multiple financial accounts can use the same currency. Donor accounts are unique by donor and currency.

For safe multi-currency accounting, I will need more than a currency string:

- transaction currency and account functional currency;
- exchange rate and rate timestamp/source;
- explicit FX gain/loss postings;
- rules for transfers between different currencies;
- rounding policy;
- reports by transaction currency and functional currency.

I must not silently compare or add amounts in different currencies.

## 16.2 Donor Restrictions and Grant Accounting

Future fund restrictions need explicit fields and rules for:

- restriction source and type;
- permitted project/expense categories;
- restriction start/end dates;
- remaining restricted amount;
- release-from-restriction events;
- grant reporting and supporting documents.

An internal project allocation should not be treated as a legal restriction unless the donor agreement says so.

## 16.3 Branch Accounting

Branch attribution can become a ledger dimension or a journal-line dimension. Branch managers should still see only their permitted branch data. Organization-wide consolidation must avoid treating transfers between branches as external revenue or expense.

## 16.4 Advanced Reporting and Financial Statements

For formal statements, I will need:

- a chart of accounts;
- journal entries and journal lines;
- debit/credit amounts with balanced-posting constraints;
- accounting periods and close procedures;
- posting/effective dates;
- account classifications;
- opening balances supported by documented entries;
- reversal/correction workflows;
- reconciliations to bank statements.

The existing operational financial transaction table can remain the source event/operations record. A formal journal can be generated from it, but it should be a deliberate accounting layer with its own validation and audit rules.

## 16.5 Budgets and Forecasting

Budgets should be separate planning models with approved versions and periods. Actuals should still come from posted transactions. Reports can compare:

```text
Budget vs. actual expenses vs. remaining project-fund amount
```

Forecasts are estimates, not ledger postings.

## 16.6 Salaries and Family Monetary Benefits

Salary and family monetary assistance are future modules. They should distinguish:

- obligation/approval records;
- payee and eligibility data;
- actual payment event;
- bank account and currency;
- project or grant restriction;
- recipient acknowledgement;
- audit evidence.

The salary amount should not be stored on the user row. Salary history belongs in a dedicated compensation/payment domain model, with the actual disbursement posted to the financial accounting workflow.

---

# Why This Final Architecture Is the Correct Design

I chose this architecture because it makes the business meaning of each financial concept explicit:

- a donation is a pledge and receipt lifecycle, not an account balance;
- a financial account represents real cash custody;
- a project fund is a designation backed by a particular financial account, not another bank account;
- an allocation earmarks funds but does not move cash;
- an expense is a real outflow and is represented in the operational financial transaction history;
- an in-kind distribution is an inventory operation, not a monetary expense;
- an audit log records who changed which business state and what the before/after snapshots were;
- authorization is scoped to the actor and the object, not just a role label.

The rejected alternatives were attractive because they made individual reads or writes look simpler. They were dangerous because they duplicated balances, obscured whether cash moved, created multiple ledgers that needed synchronization, or gave a project a balance without a traceable source.

The final design gives me one operational financial transaction history from which I can derive the bank and project-fund measures. It preserves the relationships needed to explain where money came from, which project it was designated to, and which expenses consumed it. Atomic posting and whole-object audits strengthen consistency and accountability.

I also need to be precise about the system's current accounting boundary: **this is a normalized, auditable operational ledger, not yet a complete double-entry general ledger**. That does not weaken the decisions about a single operational source of truth; it clarifies the next step if I need formal financial statements. I can add balanced journal entries and lines as a deliberate extension without reintroducing duplicated mutable balances or confusing project earmarks with cash.

This is the most reliable foundation for my charity platform because every amount has a defined business meaning, every balance can be traced to events, and future capabilities can extend the accounting model without turning the existing data into competing sources of truth.
