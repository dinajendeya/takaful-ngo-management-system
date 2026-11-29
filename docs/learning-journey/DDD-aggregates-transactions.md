# 07 - DDD, Aggregates, and Transactions

## Overview

While developing the Takaful NGO Management System, I learned that designing a database is not only about creating tables and relationships. As the system became larger, I started thinking more about business rules, ownership, consistency, and how different parts of the system should work together.

I discovered that some entities naturally belong together and should be treated as a single unit. I also learned that many business operations involve multiple database changes that must either all succeed or all fail. This led me to learn about Domain-Driven Design (DDD), aggregates, and database transactions.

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

Examples from my project:

```text
Family

Project

Distribution

Donation

Inventory

User
```

For example:

A family's phone number may change.

Its status may change.

Its address may change.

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

When I think about changing family information, I think about changing the Family aggregate rather than modifying unrelated child entities individually.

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

This aggregate tracks:

- Item quantities
- Stock levels
- Available resources

---

## Project Aggregate

```text
Project
├── ProjectParcel
└── Distribution
```

Business responsibility:

```text
Managing aid campaigns.
```

Projects represent the larger initiative while distributions represent actual aid delivery.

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

# What Is Consistency?

Consistency means that business rules remain valid.

The database should never enter an invalid state.

Examples from my project:

A family should not have:

```text
Two HEAD members
```

A donation should not be linked to multiple financial transactions.

Inventory quantities should not become negative.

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

# Understanding ACID

Professional relational databases follow ACID principles.

These principles help ensure reliable transactions.

---

# Atomicity

Atomicity means:

```text
Everything succeeds or everything fails.
```

Example:

```text
Create Distribution

Create FamilyReceivedParcel

Update Inventory
```

All operations should complete successfully.

If one fails, PostgreSQL rolls everything back.

---

# Consistency

Consistency means:

```text
Business rules must remain valid.
```

Example:

Inventory quantity should never become:

```text
-5
```

Family records should always satisfy the required constraints.

---

# Isolation

Isolation protects transactions from interfering with each other.

Example:

Two distributors attempt to distribute the last parcel at the same time.

Without proper isolation:

```text
Both users may receive the same stock.
```

The database prevents these conflicts.

---

# Durability

Durability means:

Once data is committed, it remains saved.

Even if:

```text
Server Restart

Power Failure

Application Crash
```

the committed data remains available.

---

# Using Transactions with Prisma

Prisma provides transaction support through:

```ts
await prisma.$transaction([
  operation1,
  operation2,
  operation3
]);
```

Example:

```ts
await prisma.$transaction([
  prisma.distribution.create({
    data: distributionData
  }),

  prisma.inventoryItem.update({
    where: inventoryItemKey,
    data: {
      quantity: {
        decrement: quantity
      }
    }
  })
]);
```

Both operations must succeed.

If one operation fails, Prisma rolls back the transaction.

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
```

These entities must remain synchronized.

---

## Donation Processing

```text
Donation

FinancialTransaction
```

A financial record should not exist without a corresponding donation.

---

## Family Request Approval

Approving a request may update:

```text
Family

FamilyMember

FamilyAssessment

FamilyRequest
```

These changes should occur together.

---

## Inventory Transfers

Inventory movement may require:

```text
Subtract Source Inventory

Add Destination Inventory

Create Inventory Log
```

All actions should succeed together.

---

# Service Responsibility vs Repository Responsibility

One important lesson I learned is that repositories and services have different responsibilities.

The repository is responsible for:

```text
Data Access
```

Examples:

```text
Find Family

Create Family

Update Family

Delete Family
```

The service is responsible for:

```text
Business Rules
```

Examples:

```text
Approve Family Request

Verify Family

Complete Distribution

Process Donation
```

Because services understand the complete business operation, transactions are usually coordinated at the service layer.

---

# What I Learned

While developing the Takaful NGO Management System, I learned that good database design is not only about tables and foreign keys.

It is also about understanding business boundaries, ownership, and consistency.

Aggregates helped me identify which entities naturally belong together.

Aggregate roots helped me identify where business operations should start.

Transactions helped me ensure that important operations either complete successfully or leave the database unchanged.

Together, these concepts helped me design a database and application structure that better reflects the real business processes of the organization while protecting the integrity of the data.