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

# Dynamic Query Building

As my project grew, I realized that many endpoints require optional filtering.

For example, when retrieving project funds, a user may filter by:

```text
Project
Financial Account
Project Manager
```

The challenge is that not every request contains all filters.

One request might filter by project only.

Another request may filter by project manager only.

A third request may contain no filters at all.

Instead of creating multiple repository methods for every possible scenario, I learned to build Prisma `where` clauses dynamically.

Example from my project:

```ts
const buildWhere = (
  filters: ProjectFundFilters,
): Prisma.ProjectFundWhereInput => ({
  ...(filters.projectId && {
    projectId: filters.projectId,
  }),

  ...(filters.financialAccountId && {
    financialAccountId: filters.financialAccountId,
  }),

  ...(filters.projectManagerId !== undefined && {
    project: {
      projectManagerId: filters.projectManagerId,
    },
  }),
});
```

This pattern allows me to build only the filters that are actually provided by the user.

Usage:

```ts
const funds = await prisma.projectFund.findMany({
  where: buildWhere(filters),
});
```

For example, if a project manager wants to view only the project funds assigned to their projects, I can filter using:

```ts
{
  projectManagerId: managerId
}
```

Prisma will generate the appropriate SQL query and apply only the required conditions.

This approach keeps repositories flexible, reduces duplicated query logic, and makes filtering easier to maintain as the application grows.

---

# Counting Records

In many situations, I do not need the records themselves.

Instead, I only need the total number of records.

Examples from my project include:

```text
Total Families
Total Donations
Total Project Funds
Total Distributions
Total Family Requests
```

Prisma provides:

```ts
count()
```

Example from my Project Fund Repository:

```ts
export const count = async (
  filters: ProjectFundFilters,
) =>
  prisma.projectFund.count({
    where: buildWhere(filters),
  });
```

Equivalent SQL:

```sql
SELECT COUNT(*)
FROM project_funds;
```

Suppose the database contains:

```text
Food Project Fund
Medical Project Fund
Education Project Fund
```

The result would be:

```text
3
```

Using `count()` is more efficient than loading all rows and counting them in TypeScript because PostgreSQL performs the calculation directly inside the database.

I commonly use `count()` for pagination and dashboard statistics.

---

# Understanding Aggregations

While building the accounting module, I learned that many important financial values are not stored directly.

Instead, they are calculated from financial transactions.

This introduced me to aggregate functions.

An aggregate function calculates a value from multiple database rows.

Common aggregate functions include:

```text
COUNT
SUM
AVG
MIN
MAX
```

Unlike normal queries that return records, aggregate queries return summarized information.

They are especially useful for dashboards, reporting, analytics, and financial calculations.

---

# Using SUM

The aggregate function I use most frequently is:

```text
SUM
```

A common example is calculating the total amount spent from a project fund.

Example from my repository:

```ts
const spent =
  await tx.financialTransaction.aggregate({
    where: {
      projectFundId: id,
      transactionType:
        FinancialTransactionType.PROJECT_EXPENSE,
    },
    _sum: {
      amount: true,
    },
  });
```

Equivalent SQL:

```sql
SELECT SUM(amount)
FROM financial_transactions
WHERE project_fund_id = ?
AND transaction_type = 'PROJECT_EXPENSE';
```

Imagine the ledger contains:

```text
Expense 100
Expense 250
Expense 500
```

PostgreSQL calculates:

```text
100 + 250 + 500
=
850
```

and returns:

```text
850
```

without sending all records back to the application.

This makes the query much more efficient than retrieving every row and performing the calculation manually in TypeScript.

---

# Understanding Aggregate()

Prisma provides a general-purpose method called:

```ts
aggregate()
```

It allows me to perform calculations directly inside PostgreSQL.

Example:

```ts
await prisma.financialTransaction.aggregate({
  _sum: {
    amount: true,
  },
});
```

Unlike:

```ts
findMany()
```

which returns rows, `aggregate()` returns calculated values.

Example result:

```ts
{
  _sum: {
    amount: 15000,
  },
}
```

This makes it extremely useful for financial reports and dashboard summaries.

In my accounting module, I use `aggregate()` frequently to calculate:

```text
Project Fund Balance
Total Received Funding
Total Project Expenses
Financial Reports
```

---

# Calculating Project Fund Balances

One of the most important accounting lessons I learned is that balances should be calculated from transactions instead of being stored directly.

My `ProjectFund` table does not contain:

```text
balance
totalAllocated
totalSpent
```

Instead, all financial values are derived from the ledger.

Example from my repository:

```ts
const [credits, expenses] =
  await Promise.all([
    creditCalculation,
    expenseCalculation,
  ]);
```

The balance is calculated using:

```text
Project Fund Balance

=

Allocations

+

Project Designated Donations

-

Project Expenses
```

Example:

```text
Allocation                    5,000
Designated Donation           2,000
Project Expense              -1,500

Current Balance               5,500
```

This approach makes the financial ledger the single source of truth and prevents inconsistencies between stored balances and actual transactions.

---

# Understanding Grouped Aggregations

Sometimes I do not need a single total.

Instead, I need totals grouped by a category.

For example:

```text
How many requests are pending?
How many requests are approved?
How many requests are rejected?
```

Prisma provides:

```ts
groupBy()
```

Example:

```ts
await prisma.familyRequest.groupBy({
  by: ["status"],
  _count: {
    status: true,
  },
});
```

Equivalent SQL:

```sql
SELECT status,
       COUNT(*)
FROM family_requests
GROUP BY status;
```

Possible output:

```text
PENDING      45
APPROVED     120
REJECTED     18
```

This type of query is useful for administrative dashboards and reporting pages.

---

# Understanding Upsert

While developing the accounting module, I encountered situations where a record should exist before a business process can continue.

A good example is project-designated donations.

When receiving a donation assigned to a specific project, the system requires a corresponding project fund.

The project fund may already exist.

If it does not exist, it should be created automatically.

Initially, I considered implementing:

```text
Find Fund

If Not Found

Create Fund
```

However, Prisma provides a cleaner solution:

```ts
upsert()
```

The word `upsert` combines:

```text
Update
+
Insert
```

meaning:

```text
If Record Exists → Update

If Record Does Not Exist → Create
```

Example from my repository:

```ts
export const upsertForDonation = async (
  projectId: bigint,
  financialAccountId: bigint,
  tx: Prisma.TransactionClient,
) =>
  tx.projectFund.upsert({
    where: {
      projectId_financialAccountId: {
        projectId,
        financialAccountId,
      },
    },

    create: {
      projectId,
      financialAccountId,
    },

    update: {},
  });
```

In my implementation:

```ts
update: {}
```

means:

```text
Return Existing Fund

or

Create New Fund
```

without modifying existing data.

This guarantees that every project-designated donation always has a valid project fund before financial transactions are posted.

---

# Aggregate Functions vs Loading Rows

One important lesson I learned is that PostgreSQL is significantly better at calculations than application code.

Instead of:

```ts
const transactions =
  await prisma.financialTransaction.findMany();

let total = 0;

for (const transaction of transactions) {
  total += Number(transaction.amount);
}
```

I can simply write:

```ts
await prisma.financialTransaction.aggregate({
  _sum: {
    amount: true,
  },
});
```

The database performs the calculation internally and returns only the result.

Benefits include:

```text
Less Memory Usage
Less Network Traffic
Faster Queries
Cleaner Repository Code
```

Whenever I only need a calculated value, I try to let PostgreSQL perform the work instead of moving unnecessary data into the application.

---

# Query Patterns I Use Most Often

As the Takaful NGO Management System grew, I found myself repeatedly using a small collection of Prisma query patterns.

### findUnique()

Used when retrieving a single record.

Examples:

```text
Family
Project
Donation
Distribution
```

Example:

```ts
await prisma.family.findUnique({
  where: {
    publicId,
  },
});
```

---

### findMany()

Used for lists and search results.

Examples:

```text
Verified Families
Project Funds
Distributions
Inventory Items
```

Example:

```ts
await prisma.projectFund.findMany({
  where: buildWhere(filters),
});
```

---

### count()

Used for pagination and dashboard statistics.

Examples:

```text
Total Families
Total Donations
Total Projects
```

---

### aggregate()

Used for financial calculations.

Examples:

```text
Project Fund Balance
Total Received Funding
Total Project Expenses
Account Statistics
```

---

### groupBy()

Used for dashboards and reporting.

Examples:

```text
Requests By Status
Distributions By Project
Transactions By Type
```

---

### upsert()

Used when a record should automatically exist.

Examples:

```text
Project Funds For Designated Donations
Application Settings
Configuration Records
```

These query patterns became some of the most important tools I used while implementing the repository layer of the Takaful NGO Management System. Understanding when to use each of them helped me write cleaner repositories, reduce duplicated logic, and take advantage of PostgreSQL's ability to efficiently process data.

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