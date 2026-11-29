# 01 - Database Fundamentals, Data Modeling, and Engineering Mindset

## Overview

While developing the **Takaful NGO Management System**, I spent a significant amount of time designing the database before implementing features. Throughout the project, I learned that the database is not simply a storage layer. It is a representation of the organization's business processes, rules, constraints, and relationships.

Controllers, services, repositories, and APIs can be refactored relatively easily. However, once a system contains real production data, changing a poorly designed database becomes expensive and risky. Because of this, I treated database design as a business analysis activity rather than a purely technical task.

This document summarizes the database concepts, principles, and mindset I developed while building the project.

---

# What Is a Database?

A database is an organized system for storing, managing, retrieving, and maintaining data.

In the Takaful NGO Management System, the database stores information about:

- Families
- Family Members
- Family Assessments
- Family Requests
- Branches
- Inventory
- Inventory Items
- Parcel Templates
- Projects
- Distributions
- Donations
- Financial Transactions

Rather than storing information in isolated files, the database allows these entities to be connected through relationships and business rules.

---

# Why Files Are Not Enough

When building simple applications, storing data in files may appear sufficient. As the system grows, file-based storage introduces significant limitations.

Consider the following questions:

- Which family received a specific parcel?
- Which project funded a distribution campaign?
- Which donor funded a project?
- Which branch created a family record?
- How much inventory remains after multiple distributions?

With file-based storage, answering these questions becomes increasingly difficult.

A database solves these challenges through:

- Relationships
- Constraints
- Transactions
- Indexes
- Query optimization
- Security controls

These capabilities become essential as the system grows in complexity.

---

# What Is a DBMS?

A Database Management System (DBMS) is the software responsible for managing the database.

It handles:

- Data storage
- Query execution
- User access control
- Transactions
- Backup and recovery
- Concurrency management
- Performance optimization

For this project:

```text
Application Layer
        ↓
Prisma ORM
        ↓
PostgreSQL
```

The stack consists of:

- PostgreSQL as the DBMS
- Prisma as the ORM
- Node.js as the application layer

---

# PostgreSQL vs Other Relational Databases

## PostgreSQL

The database selected for this project.

Strengths:

- Open source
- Strong ACID compliance
- Advanced indexing
- Excellent relational capabilities
- Rich support for constraints
- JSON support when needed
- Widely used in production environments

PostgreSQL is particularly suitable for systems containing complex relationships and strict data integrity requirements.

Examples from my project:

- Family → Family Members
- Project → Distribution
- Donation → Financial Transaction
- Inventory → Inventory Items

---

## MySQL

Strengths:

- Easy to learn
- Large community
- Common hosting support

Frequently used in:

- CMS systems
- Small-to-medium web applications
- Traditional web hosting environments

---

## SQL Server

Strengths:

- Microsoft ecosystem integration
- Enterprise features
- Reporting tools
- Active Directory integration

Commonly used within corporate environments.

---

## Oracle

Strengths:

- Massive scalability
- Enterprise-grade support
- Advanced optimization features

Commonly found in:

- Banking systems
- Government institutions
- Large enterprise applications

---

# Relational Databases vs NoSQL

## Relational Databases

Relational databases organize data into tables connected through relationships.

Examples from my schema:

```text
Family
    ↓
FamilyMember
```

```text
Project
    ↓
Distribution
    ↓
FamilyReceivedParcel
```

```text
Donation
    ↓
FinancialTransaction
```

These relationships are fundamental to the business domain.

Because maintaining data consistency is critical, PostgreSQL was the natural choice.

---

## NoSQL Databases

NoSQL databases typically prioritize flexibility and scalability over relational consistency.

Popular examples:

- MongoDB
- Cassandra
- DynamoDB
- Redis

They are useful when:

- Relationships are limited
- Data structures change frequently
- Horizontal scaling is the primary concern

For Takaful, the domain is highly relational, making PostgreSQL the better architectural decision.

---

# CAP Theorem (Introduction)

CAP Theorem describes three properties of distributed systems:

- Consistency
- Availability
- Partition Tolerance

In distributed environments, a system cannot fully guarantee all three simultaneously.

For business systems like Takaful, consistency is often prioritized.

Examples:

Incorrect inventory quantities are unacceptable.

Duplicate financial transactions are unacceptable.

Incorrect distribution records are unacceptable.

A brief outage is usually less damaging than corrupted business data.

---

# Data Is a Business Asset

One important lesson learned during development is that data represents the business itself.

A Family record is not simply a row in a table.

It represents:

- Real beneficiaries
- Eligibility decisions
- Aid history
- Family conditions
- Assessment outcomes

Similarly:

A Donation record represents trust from donors.

A Financial Transaction represents accountability.

An Inventory record represents physical resources that must be tracked and protected.

Because of this, data integrity became a primary design concern throughout development.

---

# Thinking in Entities Instead of Screens

A common beginner mistake is designing the database around user interface screens.

Examples:

```text
Family Screen
Inventory Screen
Project Screen
Distribution Screen
```

A better approach is to identify business entities.

Examples from my schema:

```text
Branch
User
Family
FamilyMember
FamilyAssessment
FamilyRequest
Inventory
Item
ParcelTemplate
Project
Distribution
Donation
FinancialTransaction
```

Screens can change frequently.

Business concepts tend to remain stable.

For this reason, database design should begin with entities rather than pages.

---

# Thinking in Business Rules Instead of Tables

When designing the schema, I learned to focus less on tables and more on business rules.

Instead of asking:

> What table should I create?

I learned to ask:

> What rule must always remain true?

Examples from my schema include:

A Family Member must belong to a Family.

```prisma
familyId BigInt

family Family @relation(...)
```

Only one assessment may exist for a Family.

```prisma
familyId BigInt @unique
```

A Donation may generate at most one Financial Transaction.

```prisma
donationId BigInt? @unique
```

The schema becomes a direct representation of business requirements.

---

# Understanding Data Modeling

Data modeling is the process of translating business concepts into database structures.

The goal is to answer:

- What entities exist?
- What information belongs to each entity?
- How are entities related?
- What constraints should be enforced?

Before creating tables, I first identified the major entities within the Takaful domain.

Examples:

```text
Family
FamilyMember
Project
Distribution
Inventory
Donation
FinancialTransaction
```

These entities became the foundation for the database design.

---

# What Is an Entity?

An entity represents a significant business concept.

Examples from my project:

```text
Family
User
Branch
Project
Donation
Inventory
```

Each entity receives its own model within the schema.

Example:

```prisma
model Family {
  id BigInt @id
}
```

---

# What Is an Attribute?

Attributes describe an entity.

For example:

```text
Family
├── primaryPhone
├── status
├── createdAt
└── verifiedAt
```

These become fields within the model.

```prisma
primaryPhone String
status FamilyStatus
createdAt DateTime
```

---

# Understanding Relationships

Business entities rarely exist independently.

Relationships describe how entities interact.

Examples from the project:

```text
Family → FamilyMember
Branch → Family
Project → Distribution
Distribution → FamilyReceivedParcel
Donation → FinancialTransaction
```

These relationships form the backbone of the system.

---

# One-to-One Relationship

One record relates to exactly one record.

Example:

```text
Family → FamilyAssessment
```

Each family can have one assessment.

```prisma
familyId BigInt @unique
```

The unique constraint enforces the business rule.

---

# One-to-Many Relationship

One record owns many related records.

Example:

```text
Family
    ↓
FamilyMember
```

One family may contain multiple family members.

```prisma
members FamilyMember[]
```

This is one of the most common relationship patterns.

---

# Many-to-Many Relationship

Many records can relate to many other records.

Example:

```text
ParcelTemplate
        ↕
Item
```

Implementation:

```prisma
model ParcelItem
```

The junction table stores the relationship.

---

# Preventing Bad Database Design

A database may function correctly while still being poorly designed.

The goal is not merely to make the application work.

The goal is to create a model that remains maintainable as business requirements evolve.

---

# Redundancy

Redundancy occurs when the same information is stored in multiple locations.

Bad design:

```text
Family
member1_name
member2_name
member3_name
```

This creates duplication and maintenance problems.

My design separates family members into a dedicated entity.

```text
Family
FamilyMember
```

Each member exists exactly once.

---

# Data Anomalies

A data anomaly occurs when duplicated information becomes inconsistent.

Examples:

- Updating one copy but forgetting another
- Deleting information accidentally
- Inserting incomplete records

Reducing duplication minimizes these risks.

---

# First Normal Form (1NF)

Rule:

Each column must contain a single value.

Good example:

```prisma
phone String?
```

Bad example:

```text
phones = "059...,056...,058..."
```

Each value should occupy its own field.

---

# Second Normal Form (2NF)

Rule:

Data should depend on the entire primary key.

Example:

```prisma
model ParcelItem
```

```prisma
@@id([parcelTemplateId, itemId])
```

The quantity depends on both identifiers together.

---

# Third Normal Form (3NF)

Rule:

Store information only where it naturally belongs.

Example:

Branch details belong in:

```prisma
model Branch
```

Rather than copying branch names and addresses into:

```text
Family
Inventory
Distribution
```

The relationship provides access to that information when needed.

---

# Key Lessons Learned

While developing the Takaful NGO Management System, I learned that databases are much more than a place to store information.

A well-designed database reflects:

- Business understanding
- Domain analysis
- Data integrity requirements
- Security requirements
- Scalability considerations

The quality of the schema often reflects the quality of the engineer's understanding of the business domain.

For this reason, I approached database design as the process of modeling the real world, defining business rules, and protecting data integrity before writing application code.