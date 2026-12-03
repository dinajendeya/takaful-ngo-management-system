# 07 - DDD, Aggregates, Transactions, and Database Locking

## Overview

While developing the Takaful NGO Management System, I learned that designing a database is not only about creating tables and relationships. As the system became larger, I started thinking more about business rules, ownership, consistency, and how different parts of the system should work together.

I discovered that some entities naturally belong together and should be treated as a single unit. I also learned that many business operations involve multiple database changes that must either all succeed or all fail. As I started building financial modules such as donations, project funds, project expenses, and financial transactions, I also learned that concurrent users can create consistency problems if the database is not properly protected.

This led me to learn about Domain-Driven Design (DDD), aggregates, transactions, ACID principles, and database locking.

This document summarizes the concepts I learned and how I applied them in my own project.

---

# What Is Domain-Driven Design (DDD)?

Domain-Driven Design (DDD) is an approach to software design that focuses on the business domain rather than technical details.

Instead of thinking about:

```text
Tables
Controllers
Routes
Database Queries
```

DDD encourages me to think about:

```text
Families
Projects
Inventory
Distributions
Donations
Project Funds
```

These are the actual business concepts that my application manages.

The main idea is that software should reflect the real business process as closely as possible.

---

# Thinking About Business Concepts

When I first started designing my database, it was easy to focus on tables.

For example:

```text
families
family_members
family_assessments
family_requests
```

Later, I realized that these tables all belong to the same business concept:

```text
Family
```

The business does not care about tables.

The business cares about families, beneficiaries, assessments, and requests.

This change in thinking helped me design the system more clearly.

---

# What Is an Entity?

An entity is a business object that has its own identity.

Even if its data changes over time, it is still the same entity.

Examples from my project include:

```text
Family
Project
Distribution
Donation
Inventory
User
FinancialAccount
ProjectFund
```

For example, a family's phone number may change. Its address may change. Its status may change.

However, it is still the same family.

That is why every entity has an identifier.

Example:

```prisma
id BigInt @id @default(autoincrement())
```

The identifier allows the system to distinguish one entity from another.

---

# What Is an Aggregate?

An aggregate is a group of related entities that belong together and should be managed as a single unit.

Instead of viewing everything as separate tables, I started looking at them as business groups.

For example:

```text
Family
├── FamilyMember
├── FamilyAssessment
└── FamilyRequest
```

These entities are strongly connected.

Most business operations involving a family affect one or more of these entities together.

Because of that, it makes sense to treat them as one aggregate.

---

# What Is an Aggregate Root?

An aggregate root is the main entity that controls the aggregate.

The aggregate root acts as the entry point for business operations.

In my Family module:

```text
Family
├── FamilyMember
├── FamilyAssessment
└── FamilyRequest
```

The aggregate root is:

```text
Family
```

When I think about changing family information, I think about updating the Family aggregate rather than modifying unrelated child entities individually.

This helps maintain consistency inside the aggregate.

---

# Aggregates in My Project

## Family Aggregate

The strongest aggregate in my system is:

```text
Family
├── FamilyMember
├── FamilyAssessment
└── FamilyRequest
```

Business responsibility:

```text
Managing beneficiary information.
```

Everything inside this aggregate exists because the family exists.

Without a family:

```text
FamilyMember
FamilyAssessment
FamilyRequest
```

have no business meaning.

---

## Inventory Aggregate

```text
Inventory
└── InventoryItem
```

Business responsibility:

```text
Managing available stock.
```

This aggregate tracks inventory levels, quantities, and stock availability.

---

## Project Aggregate

```text
Project
├── ProjectParcel
├── Distribution
└── ProjectFund
```

Business responsibility:

```text
Managing aid campaigns and project funding.
```

Projects represent the larger initiative, while distributions represent actual aid delivery and project funds represent allocated financial resources.

---

## Donation Aggregate

```text
Donation
└── FinancialTransaction
```

Business responsibility:

```text
Tracking donor support and financial movement.
```

Whenever a donation is received, financial records must remain consistent.

---

## Financial Aggregate

As the accounting module became larger, I began viewing several entities as part of one financial aggregate.

```text
FinancialAccount
├── FinancialTransaction
├── ProjectFund
├── Donation
└── ProjectExpense
```

Business responsibility:

```text
Managing financial records and financial consistency.
```

This aggregate ensures that every financial event can be traced through the ledger.

---

# What Is Consistency?

Consistency means that business rules remain valid.

The database should never enter an invalid state.

Examples from my project include:

A family should not have:

```text
Two HEAD members
```

A donation should not be linked to multiple financial transactions.

Inventory quantities should never become negative.

A project expense should never exceed the available project fund balance.

A rejected family request should not suddenly become approved without proper review.

The purpose of consistency is protecting the integrity of the business data.

---

# Why Transactions Are Important

Many business operations involve multiple database updates.

If only some updates succeed, the system may become inconsistent.

A transaction solves this problem.

A transaction guarantees:

```text
All operations succeed
```

or

```text
All operations fail
```

There is no partially completed state.

---

# Real Example: Distribution Process

One of the most important workflows in my project is parcel distribution.

A distribution may require:

```text
Create Distribution
Create FamilyReceivedParcel
Reduce Inventory Quantity
Create Inventory Log
```

If one operation fails:

```text
Everything should fail
```

For example:

```text
Distribution Created ✅
Inventory Updated ❌
```

would produce incorrect data.

The distribution record would exist even though inventory was never deducted.

A transaction prevents this situation.

---

# Real Example: Project Expense Posting

The same concept applies to the accounting module.

Creating a project expense may require:

```text
Validate Project
Validate Project Fund
Calculate Available Balance
Create Project Expense
Create Financial Transaction
```

If any step fails, the entire transaction should roll back.

This ensures that my financial records always remain synchronized.

---

# Understanding ACID

Professional relational databases such as PostgreSQL follow ACID principles.

These principles help ensure reliable transactions and accurate business data.

---

# Atomicity

Atomicity means that a transaction is treated as a single unit of work.

Either everything succeeds or everything fails.

A project expense posting might perform the following operations:

```text
Create Project Expense
Create Financial Transaction
Update Related Records
```

If one operation fails, PostgreSQL rolls back all previous changes.

The database never saves only part of the operation.

---

# Consistency

Consistency means that business rules remain valid before and after a transaction.

Examples from my project include:

```text
Inventory Quantity Cannot Be Negative
Project Fund Balance Cannot Become Negative
Every Expense Must Have A Financial Transaction
Every Financial Transaction Must Reference Valid Business Data
```

Consistency ensures that invalid states cannot be committed to the database.

---

# Isolation

Isolation protects transactions from interfering with each other.

Imagine a project fund has:

```text
1,000 USD
```

Two finance managers simultaneously submit expenses:

```text
Expense A = 700 USD
Expense B = 700 USD
```

Without proper isolation, both requests may see:

```text
Available Balance = 1,000 USD
```

and both could be approved.

This would create an invalid balance.

Isolation prevents these conflicts and ensures each transaction behaves as if it were running alone.

---

# Durability

Durability means that once a transaction is committed, the data remains saved.

Even if the following occur immediately after the commit:

```text
Server Restart
Application Crash
Database Restart
Power Failure
```

the committed data remains available.

This is particularly important for financial information where losing transactions would be unacceptable.

---

# Understanding Database Locks

While learning about transactions, I discovered that transactions alone do not solve every consistency problem.

Sometimes multiple users can access the same data at the same time.

For example, a project fund may currently have:

```text
Available Balance = 1,000 USD
```

Two finance managers attempt to create expenses worth:

```text
700 USD
700 USD
```

Without locking, both transactions may validate successfully and overspend the fund.

To prevent this, PostgreSQL provides row-level locks.

These locks allow a transaction to temporarily reserve a record while a critical business operation is being processed.

---

# FOR UPDATE Lock

I use `FOR UPDATE` when I am about to modify financial data.

Example from my project:

```ts
export const lockForPosting = async (
  id: bigint,
  tx: Prisma.TransactionClient,
) =>
  tx.$queryRaw`
    SELECT "id"
    FROM "project_funds"
    WHERE "id" = ${id}
    FOR UPDATE
  `;
```

When posting a project expense, I first lock the project fund.

My workflow becomes:

```text
Lock Project Fund
Calculate Available Balance
Validate Sufficient Funds
Create Financial Transaction
Create Project Expense
Commit Transaction
```

The lock ensures that another transaction cannot modify the same project fund until the current transaction completes.

This prevents concurrent spending from creating invalid balances.

---

# FOR SHARE Lock

Sometimes I only need to validate data instead of modifying it.

In those situations, I use `FOR SHARE`.

Example from my project:

```ts
export const lockForFinancialPosting = async (
  id: bigint,
  tx: Prisma.TransactionClient,
) =>
  tx.$queryRaw`
    SELECT "id"
    FROM "projects"
    WHERE "id" = ${id}
    FOR SHARE
  `;
```

Before posting a project expense, I may need to verify that:

```text
The Project Exists
The Project Is Active
The Manager Assignment Is Valid
```

I am not modifying the project itself, but I do not want another transaction changing it while the validation is being performed.

`FOR SHARE` prevents updates while still allowing other transactions to read the project.

---

# Why I Use Raw SQL

Most of my database queries use Prisma methods such as:

```ts
findUnique()
findMany()
create()
update()
delete()
```

However, Prisma does not currently provide built-in support for PostgreSQL locking clauses such as:

```sql
FOR UPDATE
```

and

```sql
FOR SHARE
```

Because of that, I use:

```ts
tx.$queryRaw
```

to execute SQL directly.

Example:

```ts
await tx.$queryRaw`
  SELECT "id"
  FROM "project_funds"
  WHERE "id" = ${fundId}
  FOR UPDATE
`;
```

Prisma safely converts:

```ts
${fundId}
```

into a parameterized query, which protects the application from SQL injection.

---

# Combining Transactions and Locks

As my accounting module became more sophisticated, I learned that transactions and locks solve different problems.

Transactions guarantee that:

```text
All Operations Succeed
or
All Operations Fail
```

Locks guarantee that:

```text
Other Transactions Cannot Interfere
While The Current Transaction Is Running
```

Both are necessary.

A transaction without locking may still allow concurrent requests to create invalid financial data.

A lock without a transaction may protect a record temporarily but still leave the database partially updated if an error occurs.

Using both together provides strong consistency.

---

# Using Transactions with Prisma

Prisma provides transaction support through:

```ts
await prisma.$transaction([
  operation1,
  operation2,
  operation3,
]);
```

Example:

```ts
await prisma.$transaction([
  prisma.distribution.create({
    data: distributionData,
  }),

  prisma.inventoryItem.update({
    where: inventoryItemKey,
    data: {
      quantity: {
        decrement: quantity,
      },
    },
  }),
]);
```

Both operations must succeed.

If one operation fails, Prisma automatically rolls back the transaction.

---

# When I Should Use Transactions

Not every database operation requires a transaction.

However, transactions become important whenever multiple records must remain consistent.

In my project, transactions are useful in the following scenarios.

---

## Distribution Operations

```text
Distribution
FamilyReceivedParcel
InventoryItem
InventoryLog
```

These entities must remain synchronized.

---

## Donation Processing

```text
Donation
FinancialTransaction
```

A financial transaction should never exist without the donation that produced it.

---

## Project Fund Allocation

```text
ProjectFund
FinancialTransaction
```

Allocations and ledger entries should always be created together.

---

## Project Expense Posting

```text
ProjectExpense
FinancialTransaction
ProjectFund
```

These records must remain consistent.

---

## Inventory Transfers

```text
Subtract Source Inventory
Add Destination Inventory
Create Inventory Log
```

All actions should either succeed together or fail together.

---

# Service Responsibility vs Repository Responsibility

One important lesson I learned is that repositories and services have different responsibilities.

The repository is responsible for data access.

Examples include:

```text
Find Family
Create Family
Update Family
Delete Family
```

Repositories understand how to interact with the database.

The service is responsible for business rules.

Examples include:

```text
Approve Family Request
Complete Distribution
Process Donation
Post Project Expense
Allocate Funds
```

Services coordinate multiple repositories and usually own the transaction.

As a result, transactions are typically started at the service layer rather than inside individual repositories.

---

# What I Learned

While developing the Takaful NGO Management System, I learned that good database design is not only about tables and foreign keys.

It is also about understanding business boundaries, ownership, consistency, and financial correctness.

Aggregates helped me identify which entities naturally belong together.

Aggregate roots helped me identify where business operations should start.

Transactions helped me ensure that important operations either complete successfully or leave the database unchanged.

ACID principles helped me understand why relational databases are reliable.

Database locking helped me protect critical financial operations from concurrent access and race conditions.

Together, DDD, aggregates, transactions, ACID principles, and row-level locking helped me design an application that better reflects real business processes while protecting the integrity of beneficiary, inventory, project, donation, and financial data.