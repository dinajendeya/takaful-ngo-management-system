# 05 - Domain Relationships: Composition, Association, and Aggregation

## Overview

While developing the Takaful NGO Management System, I learned that not all relationships are equal.

At first, it was easy to view every relationship simply as a foreign key between two tables. As the system grew, I realized that different relationships represent different business meanings.

Some entities cannot exist without their parent.

Some entities are shared across multiple parts of the system.

Some entities are simply connected without ownership.

Understanding these distinctions helped me model the domain more accurately and make better architectural decisions.

This document summarizes the three relationship types I encountered while designing the system:

- Composition
- Aggregation
- Association

These concepts originate from object-oriented modeling and Domain-Driven Design (DDD), but they are equally useful when designing databases.

---

# Why Relationship Semantics Matter

Consider the following relationships:

```text
Family → FamilyMember

User → Distribution

Distribution → FamilyReceivedParcel
```

All of them use foreign keys.

However, they do not represent the same business relationship.

The question is not:

> Is there a foreign key?

The question is:

> What does this relationship mean from a business perspective?

This distinction affects:

- Ownership
- Lifecycle management
- Delete behavior
- Aggregate boundaries
- Service responsibilities

---

# Composition

## Definition

Composition represents a strong ownership relationship.

A child entity cannot exist without its parent.

The parent owns the entire lifecycle of the child.

If the parent is deleted, the child should also disappear.

---

# Real Example: Family and Family Members

```text
Family
 ├─ Ahmed
 ├─ Fatima
 ├─ Omar
 └─ Sara
```

Business meaning:

A Family Member does not exist independently.

The member exists only because the family exists.

---

# Database Representation

From my schema:

```prisma
model FamilyMember {
  familyId BigInt

  family Family @relation(
    fields: [familyId],
    references: [id],
    onDelete: Cascade
  )
}
```

Notice:

```prisma
onDelete: Cascade
```

This is a strong indicator of composition.

When a Family is deleted:

```text
Family disappears
      ↓
FamilyMembers disappear
```

---

# Another Composition Example

```text
Family
      ↓
FamilyAssessment
```

Business rule:

The assessment describes a specific family.

Without the family, the assessment has no meaning.

From the schema:

```prisma
family Family @relation(
  fields: [familyId],
  references: [id],
  onDelete: Cascade
)
```

This relationship also behaves as composition.

---

# Composition Characteristics

A composition relationship usually means:

- Strong ownership
- Shared lifecycle
- Child cannot exist independently
- Parent controls modifications
- Cascade deletion is common

Typical examples from my project:

```text
Family
 ├─ FamilyMember
 └─ FamilyAssessment
```

---

# Aggregation

## Definition

Aggregation represents a weaker ownership relationship.

Entities are related, but each can exist independently.

Deleting one entity should not automatically destroy the other.

---

# Real Example: Parcel Templates and Items

Consider:

```text
ParcelTemplate
        ↓
     ParcelItem
        ↓
       Item
```

A parcel template may contain:

```text
Rice
Sugar
Oil
```

The parcel template may later be deleted.

The inventory item itself should continue to exist because it is a business entity used elsewhere.

---

# Real Example: Inventory and Item

From my schema:

```text
Inventory
        ↓
InventoryItem
        ↓
Item
```

Business meaning:

Inventory references items.

The inventory does not own the item.

The item exists independently.

Example:

```text
Rice
```

may be used by:

```text
Inventory A
Inventory B
Parcel Template A
Parcel Template B
```

Deleting one inventory should not delete Rice from the system.

---

# Database Representation

From my schema:

```prisma
inventory Inventory @relation(
  fields: [inventoryId],
  references: [id],
  onDelete: Restrict
)
```

and

```prisma
item Item @relation(
  fields: [itemId],
  references: [id],
  onDelete: Restrict
)
```

Notice:

```prisma
onDelete: Restrict
```

This indicates that the entities are independent.

Neither side fully owns the other.

---

# Aggregation Characteristics

Aggregation usually means:

- Weak ownership
- Independent lifecycle
- Shared business entities
- No cascade deletion
- Reference-based relationship

Examples from my project:

```text
Inventory → Item

ParcelTemplate → Item

Project → ParcelTemplate
```

---

# Association

## Definition

Association is the simplest relationship type.

One entity references another, but neither entity owns the other.

The relationship merely describes an interaction.

---

# Real Example: User Created Family

From my schema:

```prisma
createdById BigInt
```

```prisma
createdBy User @relation(...)
```

Business meaning:

```text
User created Family
```

The user and family remain independent entities.

Deleting a family should not delete the user.

Deleting a user should not destroy the family record.

The relationship simply records who performed the action.

---

# Real Example: User Distributed Aid

From my schema:

```prisma
distributedBy User
```

Business meaning:

```text
User
    ↓
Distribution
```

The user does not own the distribution.

The distribution does not own the user.

The relationship only identifies responsibility.

---

# Real Example: User Reviewed Family Request

```text
User
    ↓
FamilyRequest
```

Used to answer:

- Who approved it?
- Who rejected it?
- Who reviewed it?

The relationship exists for accountability purposes.

---

# Association Characteristics

Association usually means:

- No ownership
- Independent lifecycle
- Reference only
- Often records responsibility or interaction

Examples from my schema:

```text
User → Family

User → Distribution

User → Project

User → FamilyRequest

User → FinancialTransaction
```

---

# Comparing the Three Relationship Types

| Type | Ownership | Independent Lifecycle | Delete Parent |
|--------|----------|----------|----------|
| Composition | Strong | No | Child disappears |
| Aggregation | Weak | Yes | Child survives |
| Association | None | Yes | Relationship only |

---

# Viewing My Database Through Relationship Semantics

Looking at my database from a DDD perspective:

## Composition

```text
Family
 ├─ FamilyMember
 └─ FamilyAssessment
```

The Family controls these entities.

---

## Aggregation

```text
Inventory
 └─ Item

ParcelTemplate
 └─ Item

Project
 └─ ParcelTemplate
```

The related entities remain independent.

---

## Association

```text
User
 ├─ Family
 ├─ Distribution
 ├─ Project
 └─ FinancialTransaction
```

The User participates in actions but does not own these entities.

---

# Why This Matters for Software Architecture

Before learning these concepts, I often viewed relationships as technical details.

After working on the Takaful database, I realized that relationships represent business meaning.

Understanding whether a relationship is:

- Composition
- Aggregation
- Association

helps determine:

- Ownership boundaries
- Aggregate boundaries
- Cascade rules
- Service responsibilities
- Deletion policies
- Domain behavior

These concepts become increasingly important as systems grow in complexity.

---

# Key Takeaways

While developing the Takaful NGO Management System, I learned that foreign keys alone do not explain a domain model.

Every relationship carries business meaning.

Composition represents ownership.

Aggregation represents collaboration between independent entities.

Association represents interaction without ownership.

By identifying the correct relationship type, I can design more accurate database models, clearer service boundaries, and a domain structure that better reflects the real-world business process being implemented.