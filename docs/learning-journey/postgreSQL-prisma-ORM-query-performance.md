# 06 - PostgreSQL, SQL, ORM, and Query Performance

## Overview

While developing the Takaful NGO Management System, I spent most of my time interacting with the database through Prisma rather than writing raw SQL queries directly. As the project grew, I realized that using an ORM does not remove the need to understand SQL. In reality, understanding SQL became even more important because every Prisma query eventually translates into SQL executed by PostgreSQL.

Learning how Prisma, SQL, and PostgreSQL work together helped me design better repositories, debug issues more efficiently, and understand the performance impact of my database decisions.

This document summarizes the database querying concepts, ORM concepts, and performance principles I learned while building the project.

---

# My Database Stack

The database layer of my project follows the following architecture:

```text
Service Layer
       ↓
Repository Layer
       ↓
Prisma ORM
       ↓
PostgreSQL
```

When a service needs data, it does not communicate directly with PostgreSQL.

Instead:

1. The Service calls the Repository.
2. The Repository uses Prisma.
3. Prisma generates SQL.
4. PostgreSQL executes the SQL query.
5. The result is returned to the application.

Understanding this flow helped me better separate responsibilities across my backend layers.

---

# What Is an ORM?

ORM stands for:

```text
Object Relational Mapping
```

An ORM acts as a bridge between application objects and relational database tables.

Without an ORM:

```sql
SELECT *
FROM families
WHERE id = 1;
```

With Prisma:

```ts
const family = await prisma.family.findUnique({
  where: {
    id: 1n
  }
});
```

Both queries retrieve the same data.

The difference is that Prisma allows me to work with TypeScript objects rather than writing SQL manually.

---

# Why I Use Prisma

Prisma provides several advantages during development:

- Type safety
- Auto-completion
- Cleaner code
- Schema synchronization
- Migrations support
- Reduced boilerplate
- Protection against common query mistakes

For example, Prisma already knows my model structure:

```prisma
model Family {
  id           BigInt @id
  publicId     String
  primaryPhone String
}
```

As a result, TypeScript can help me catch errors before the application even runs.

---

# Prisma Does Not Replace SQL

One important lesson I learned is that Prisma is not a replacement for SQL.

Prisma generates SQL behind the scenes.

Because of that, understanding SQL helps me:

- Debug repository logic
- Read query execution plans
- Optimize slow database operations
- Understand indexing
- Identify inefficient queries

Professional backend engineers understand both the ORM layer and the database layer.

---

# Reading Data with SELECT

The most common database operation is retrieving data.

Prisma:

```ts
const families = await prisma.family.findMany();
```

Equivalent SQL:

```sql
SELECT *
FROM families;
```

This retrieves all family records from the database.

---

# Filtering Data

In my project, I often need specific records rather than all records.

For example, retrieving only verified families.

Prisma:

```ts
const verifiedFamilies = await prisma.family.findMany({
  where: {
    status: "VERIFIED"
  }
});
```

Equivalent SQL:

```sql
SELECT *
FROM families
WHERE status = 'VERIFIED';
```

This is essentially a SELECT statement combined with a filter.

---

# Finding a Single Record

A common operation in the Family Module is finding a family by its public ID.

Prisma:

```ts
const family = await prisma.family.findUnique({
  where: {
    publicId: "FAM-0001"
  }
});
```

Equivalent SQL:

```sql
SELECT *
FROM families
WHERE public_id = 'FAM-0001';
```

Because `publicId` is unique, PostgreSQL can locate the record efficiently.

---

# Creating Data with INSERT

When a family is registered, a new record is inserted into the database.

Prisma:

```ts
await prisma.family.create({
  data: {
    publicId: "FAM-0001",
    primaryPhone: "059XXXXXXX",
    passwordHash: hashedPassword,
    branchId: 1n,
    originalAddressId: 1n,
    currentAddressId: 1n,
    createdById: 1n
  }
});
```

Equivalent SQL:

```sql
INSERT INTO families (...)
VALUES (...);
```

The database stores the newly created family record.

---

# Updating Data

Updating records is another operation I use frequently.

For example, approving a family registration.

Prisma:

```ts
await prisma.family.update({
  where: {
    id: familyId
  },
  data: {
    status: "VERIFIED",
    verifiedById: userId,
    verifiedAt: new Date()
  }
});
```

Equivalent SQL:

```sql
UPDATE families
SET status = 'VERIFIED'
WHERE id = ?;
```

This modifies an existing record without creating a new one.

---

# Deleting Data

Prisma:

```ts
await prisma.family.delete({
  where: {
    id: familyId
  }
});
```

Equivalent SQL:

```sql
DELETE
FROM families
WHERE id = ?;
```

Although simple, deletion requires careful design because it can affect related entities.

This is where understanding relationship ownership becomes important.

---

# Understanding JOINs

Most business data is spread across multiple tables.

For example:

```text
Family
      ↓
FamilyMember
```

The database stores them separately.

To retrieve them together, PostgreSQL performs a JOIN.

Prisma:

```ts
const families = await prisma.family.findMany({
  include: {
    members: true
  }
});
```

Equivalent SQL:

```sql
SELECT *
FROM families f
JOIN family_members fm
  ON fm.family_id = f.id;
```

Understanding JOINs helped me better understand how Prisma loads related data.

---

# Loading Deep Relationships

One advantage of Prisma is that it makes complex joins easier to express.

Prisma:

```ts
const distribution = await prisma.distribution.findUnique({
  where: {
    id: distributionId
  },
  include: {
    project: true,
    receivedParcels: {
      include: {
        family: true,
        parcelTemplate: true
      }
    }
  }
});
```

Behind the scenes, PostgreSQL performs multiple joins to construct the final object graph.

Understanding this helped me become more aware of potentially expensive queries.

---

# Aggregations

Aggregations help summarize data rather than retrieve individual records.

For example:

How many family requests exist in each status?

Prisma:

```ts
await prisma.familyRequest.groupBy({
  by: ["status"],
  _count: {
    status: true
  }
});
```

Equivalent SQL:

```sql
SELECT status,
       COUNT(*)
FROM family_requests
GROUP BY status;
```

This type of query is useful for dashboards and reports.

---

# GROUP BY

GROUP BY allows me to organize records into groups.

Example:

Count how many distributions belong to each project.

SQL:

```sql
SELECT project_id,
       COUNT(*)
FROM distributions
GROUP BY project_id;
```

This produces summarized business information rather than raw rows.

---

# HAVING

HAVING filters grouped results.

Example:

Projects with more than 100 distributions.

SQL:

```sql
SELECT project_id,
       COUNT(*)
FROM distributions
GROUP BY project_id
HAVING COUNT(*) > 100;
```

HAVING is similar to WHERE but operates after grouping.

---

# Views

A View is a saved query that behaves like a virtual table.

Example:

```sql
CREATE VIEW verified_families AS
SELECT *
FROM families
WHERE status = 'VERIFIED';
```

Views can simplify reporting and dashboard queries.

Although I did not use them extensively in my project, they are useful for large systems where the same query is executed repeatedly.

---

# Common Table Expressions (CTE)

CTEs help organize complex queries.

Example:

```sql
WITH verified_families AS (
    SELECT *
    FROM families
    WHERE status = 'VERIFIED'
)
SELECT *
FROM verified_families;
```

CTEs improve readability and maintainability when working with large reports.

---

# Why Query Performance Matters

During development, my database contained hundreds of records.

A production system may eventually contain:

```text
100,000 Families

500,000 Family Members

Several years of Distributions

Several years of Financial Transactions
```

Queries that feel fast during development may become slow in production.

Because of that, I learned to think about performance early.

---

# What Is a Table Scan?

Suppose I want to find a family using its phone number.

Query:

```sql
SELECT *
FROM families
WHERE primary_phone = '059XXXXXXX';
```

Without an index, PostgreSQL may need to examine every row in the table.

```text
Row 1
Row 2
Row 3
...
Row 100,000
```

This process is called a table scan.

As the data grows, table scans become expensive.

---

# What Is an Index?

An index is a special data structure that helps PostgreSQL locate records quickly.

Similar to a book index, PostgreSQL can jump directly to the data instead of reading every row.

Indexes are one of the most important performance tools available to database engineers.

---

# Unique Indexes in My Schema

Prisma automatically creates indexes for unique fields.

Example:

```prisma
publicId String @unique
```

```prisma
email String @unique
```

```prisma
primaryPhone String @unique
```

These fields are frequently searched and therefore benefit from indexed lookups.

---

# Composite Indexes in My Schema

Prisma also supports multi-column indexes.

Example:

```prisma
@@unique([branchId, name])
```

From:

```prisma
model Inventory
```

This allows PostgreSQL to efficiently search inventories by:

```text
branchId + name
```

instead of scanning the table.

---

# Indexes I Added Throughout the Project

Examples:

```prisma
@@index([familyId])

@@index([projectId])

@@index([branchId])

@@index([createdById])

@@index([status])
```

These indexes support the queries my application performs most often.

For example:

```prisma
@@index([status])
```

helps when retrieving:

```ts
await prisma.family.findMany({
  where: {
    status: "VERIFIED"
  }
});
```

---

# Understanding the Query Planner

PostgreSQL does not execute queries blindly.

It contains a Query Planner.

The planner decides:

- Which index to use
- Which join strategy to use
- Whether a table scan is needed
- How records should be filtered

before the query actually runs.

Understanding this helped me realize that writing a query is only part of the story.

The database still decides how that query will be executed.

---

# EXPLAIN

The EXPLAIN command shows the execution plan chosen by PostgreSQL.

Example:

```sql
EXPLAIN
SELECT *
FROM families
WHERE public_id = 'FAM-0001';
```

This allows me to inspect how PostgreSQL plans to execute the query.

---

# EXPLAIN ANALYZE

EXPLAIN ANALYZE is even more useful.

Example:

```sql
EXPLAIN ANALYZE
SELECT *
FROM families
WHERE public_id = 'FAM-0001';
```

Unlike EXPLAIN, it actually executes the query and shows:

- Execution time
- Rows scanned
- Index usage
- Query cost

This is one of the most valuable tools for diagnosing slow queries.

---

# Database Tools I Used

## Prisma Studio

Useful for:

- Viewing records
- Debugging data
- Exploring relationships
- Testing entities quickly

---

## pgAdmin

Useful for:

- Managing PostgreSQL
- Running raw SQL queries
- Inspecting indexes
- Viewing execution plans

---

## DBeaver

Useful for:

- Database exploration
- ERD generation
- Query development
- PostgreSQL administration

---

# Key Lessons Learned

While building the Takaful NGO Management System, I learned that Prisma makes database access simpler, but understanding SQL remains essential.

Prisma helps me work efficiently.

SQL helps me understand what the database is actually doing.

Indexes help those queries remain fast as the system grows.

PostgreSQL executes the queries, Prisma provides the abstraction layer, and my responsibility as a backend engineer is understanding both layers well enough to build reliable, maintainable, and scalable systems.