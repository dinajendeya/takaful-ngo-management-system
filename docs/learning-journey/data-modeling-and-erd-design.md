# 02 - Data Modeling and ERD Design

## Overview

One of the most valuable lessons I learned while developing the Takaful NGO Management System is that a good database design begins long before writing Prisma models, SQL queries, or API endpoints.

Before creating tables, I first needed to understand the business itself.

Questions such as:

- Who are the main actors in the system?
- What information should be stored?
- What business rules must always remain true?
- How are different concepts related?

The purpose of data modeling is to transform business requirements into a structured database design.

An ERD (Entity Relationship Diagram) is the blueprint that helps visualize those business concepts and relationships before implementation.

---

# From Requirements to Database Design

During development, I learned to follow a simple process whenever designing a new module:

```text
Business Requirement
        ↓
Business Entities
        ↓
Relationships
        ↓
ERD
        ↓
Prisma Schema
        ↓
Database Tables
```

Instead of immediately creating models, I first modeled the business.

For example:

Requirement:

```text
Families receive aid parcels through distribution campaigns.
```

From this requirement I can identify:

```text
Family
Distribution
Parcel
Project
```

These entities eventually become database models.

---

# What Is an ERD?

ERD stands for Entity Relationship Diagram.

It is a visual representation of:

- Entities
- Attributes
- Relationships
- Business rules

An ERD allows engineers to validate the design before implementation begins.

Rather than discovering mistakes after coding, problems can be identified during the design stage.

---

# Identifying Entities

The first step is identifying the important business concepts.

Looking at the Takaful system, some of the major entities include:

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

Each entity eventually becomes a Prisma model.

Example:

```prisma
model Family
```

```prisma
model Project
```

```prisma
model Distribution
```

---

# Identifying Attributes

After identifying entities, I determine what information belongs to each one.

Example:

```text
Family
```

Attributes:

```text
publicId
primaryPhone
status
createdAt
verifiedAt
```

Schema:

```prisma
model Family {
  publicId     String
  primaryPhone String
  status       FamilyStatus
}
```

Each attribute represents a business fact about the entity.

---

# Understanding Primary Keys

A primary key uniquely identifies a record.

Examples from my schema:

```prisma
id BigInt @id @default(autoincrement())
```

Examples:

```text
Family
    id

Project
    id

Distribution
    id

Donation
    id
```

The primary key allows the database to uniquely identify every record.

Without primary keys, relationships could not be established reliably.

---

# Understanding Foreign Keys

Foreign keys connect entities together.

Example:

```prisma
familyId BigInt
```

```prisma
family Family @relation(...)
```

This creates a connection between:

```text
FamilyMember
        ↓
Family
```

Another example:

```prisma
projectId BigInt
```

```prisma
project Project @relation(...)
```

Creating:

```text
Distribution
        ↓
Project
```

Foreign keys are the foundation of relational databases.

---

# Understanding Relationships

Relationships describe how entities interact.

Most business rules are expressed through relationships.

Examples from the project:

```text
Family → FamilyMember

Family → FamilyAssessment

Family → FamilyRequest

Project → Distribution

Distribution → FamilyReceivedParcel

Donation → FinancialTransaction
```

Understanding these relationships is one of the most important database design skills.

---

# Understanding Cardinality

Cardinality describes how many records may participate in a relationship.

Common cardinalities include:

- One-to-One
- One-to-Many
- Many-to-Many

---

# One-to-One Relationship

A record can be related to only one other record.

Example from my project:

```text
Family
      ↓
FamilyAssessment
```

Business Rule:

A family may have only one assessment.

Implementation:

```prisma
familyId BigInt @unique
```

The unique constraint enforces the one-to-one relationship.

---

# One-to-Many Relationship

The most common relationship type.

Example:

```text
Family
      ↓
FamilyMember
```

Business Rule:

A family can contain multiple family members.

Implementation:

```prisma
members FamilyMember[]
```

and

```prisma
familyId BigInt
```

Examples from my schema:

```text
Branch → Families

Branch → Users

Project → Distributions

Family → FamilyRequests

Family → FamilyMembers
```

---

# Many-to-Many Relationship

Many records can be related to many other records.

These relationships require a junction table.

Example from my schema:

```text
ParcelTemplate
        ↕
Item
```

Implementation:

```prisma
model ParcelItem
```

```prisma
parcelTemplateId
itemId
```

This junction entity defines which items belong to a parcel template.

Another example:

```text
Inventory
        ↕
Item
```

Implementation:

```prisma
model InventoryItem
```

Many inventories can contain many items.

Many items can exist in many inventories.

---

# Real ERD Example From My Project

A simplified view of the Family module:

```text
Branch
  │
  ├──────────────┐
  │              │
  ▼              ▼
User          Family
                │
                ├─────────────► FamilyMember
                │
                ├─────────────► FamilyAssessment
                │
                └─────────────► FamilyRequest
```

This ERD helped me understand the business structure before implementing the Prisma models.

---

# Real ERD Example From My Distribution Module

```text
Project
   │
   ▼
Distribution
   │
   ▼
FamilyReceivedParcel
   │
   ├──────────► Family
   │
   └──────────► ParcelTemplate
```

This design represents how aid parcels move from a project to beneficiaries.

---

# Real ERD Example From My Inventory Module

```text
Inventory
      │
      ▼
InventoryItem
      ▲
      │
     Item
```

This allows:

- Multiple inventories
- Shared item catalog
- Stock tracking per inventory

without duplicating item information.

---

# Why I Design the ERD Before Writing Code

One lesson I learned during development is that Prisma should not be the starting point.

Creating models first often leads to repeated refactoring.

Instead, my workflow became:

```text
Understand the business
        ↓
Identify entities
        ↓
Define relationships
        ↓
Draw ERD
        ↓
Create Prisma models
        ↓
Build APIs
```

This approach helped me make better architectural decisions and prevented many design mistakes before implementation began.

---

# Key Takeaways

Data modeling is the process of translating business requirements into entities, relationships, constraints, and business rules.

The ERD acts as the blueprint for the database.

Throughout the development of the Takaful NGO Management System, I learned that spending time on the ERD before writing code significantly reduces future refactoring and leads to a more maintainable and scalable database design.

A well-designed ERD is often the clearest indicator that the engineer understands the business domain they are building.