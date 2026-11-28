# 03 - PostgreSQL, Prisma Setup, and My Database Development Workflow

## Overview

While building the Takaful NGO Management System, PostgreSQL became the foundation of my entire backend. Every major feature in the system eventually stores, reads, updates, or analyzes data inside the database.

To interact with PostgreSQL, I chose Prisma ORM because it provides a type-safe developer experience, integrates well with TypeScript, and reduces much of the repetitive SQL boilerplate commonly found in backend applications.

This document summarizes how I set up PostgreSQL and Prisma, how I structure my schema, how Prisma generates the client used by my repositories, and the workflow I follow whenever I make database changes.

---

# My Database Architecture

The database layer of my project follows the following architecture:

```text
Controller
      ↓
Service
      ↓
Repository
      ↓
Prisma Client
      ↓
PostgreSQL
```

The controller handles incoming requests.

The service contains business logic.

The repository handles data access.

Prisma translates application queries into SQL.

PostgreSQL stores and manages the data.

This separation allows me to change business logic without directly affecting database operations.

---

# Why I Chose PostgreSQL

For the Takaful NGO Management System, I needed a database capable of supporting:

- Complex relationships
- Strong consistency guarantees
- Financial records
- Inventory management
- Distribution tracking
- Family assessments
- Auditability

PostgreSQL was a natural choice because it provides:

- ACID transactions
- Excellent relational support
- Advanced indexing
- Strong integrity constraints
- Production-grade reliability

Since most business operations in my system depend on relationships between entities, PostgreSQL fit my requirements well.

---

# Installing PostgreSQL

On Ubuntu, PostgreSQL can be installed using:

```bash
sudo apt update

sudo apt install postgresql postgresql-contrib
```

Verify installation:

```bash
psql --version
```

Example output:

```text
psql (PostgreSQL) 17.x
```

---

# Creating My Database

Open PostgreSQL:

```bash
sudo -u postgres psql
```

Create a database:

```sql
CREATE DATABASE takaful_db;
```

List available databases:

```sql
\l
```

Connect to a database:

```sql
\c takaful_db
```

Exit PostgreSQL:

```sql
\q
```

---

# Installing Prisma

Inside my project:

```bash
npm install prisma @prisma/client
```

Initialize Prisma:

```bash
npx prisma init
```

Prisma creates:

```text
.env

prisma/
└── schema.prisma
```

These files become the foundation of the database layer.

---

# Configuring the Database Connection

Prisma reads the database connection string from the environment variables.

Example:

```env
DATABASE_URL="postgresql://postgres:password@localhost:5432/takaful_db"
```

This connection string defines:

```text
Database Type
Username
Password
Host
Port
Database Name
```

Prisma uses this information when generating migrations and executing queries.

---

# Understanding My Prisma Schema

The Prisma schema acts as the single source of truth for the database structure.

My schema contains four major sections:

```text
Generator
Datasource
Enums
Models
```

---

# Generator

The generator section tells Prisma how to generate the client.

From my project:

```prisma
generator client {
  provider = "prisma-client"
  output   = "../src/generated/prisma"
}
```

Purpose:

```text
Generate a type-safe Prisma Client
```

Output location:

```text
src/generated/prisma
```

I prefer generating the client into a dedicated folder rather than using the default location because it keeps generated code organized.

---

# Refactoring the Database Schema

One important lesson I learned while working with Prisma is that I should never modify generated files directly.

The generated Prisma Client is created automatically from:

```prisma
schema.prisma
```

This means the Prisma schema is the source of truth.

Whenever I need to:

- Add a model
- Remove a model
- Rename a field
- Add a relationship
- Create an index
- Add an enum value
- Modify constraints

I should always update:

```prisma
prisma/schema.prisma
```

instead of modifying generated files.

Incorrect approach:

```text
src/generated/prisma
```

```text
❌ Edit generated files manually
```

Any changes made inside the generated directory will eventually be overwritten the next time Prisma regenerates the client.

Correct approach:

```text
prisma/schema.prisma
```

```text
✅ Update the schema definition
```

Then run:

```bash
npx prisma migrate dev --name describe_change
```

and regenerate the client:

```bash
npx prisma generate
```

Prisma will automatically regenerate all required types, models, queries, and relations.

---

# My Refactoring Workflow

Whenever I need to refactor the database structure, I follow these steps:

## Step 1

Update:

```prisma
schema.prisma
```

Example:

Rename:

```prisma
emergencyPhone
```

to:

```prisma
secondaryPhone
```

---

## Step 2

Create a migration.

```bash
npx prisma migrate dev --name rename_emergency_phone
```

Prisma generates the SQL required to update PostgreSQL.

---

## Step 3

Generate the new client.

```bash
npx prisma generate
```

---

## Step 4

Fix TypeScript compilation errors.

The generated types now reflect the new schema.

Any affected repositories, services, DTOs, or validations will be highlighted by TypeScript.

---

## Step 5

Run tests and verify business functionality.

This ensures the refactoring changed only the database structure and did not break application behavior.

---

# Why This Matters

As the project grows, database refactoring becomes unavoidable.

New requirements appear.

Business rules evolve.

Relationships change.

A professional database workflow treats:

```prisma
schema.prisma
```

as the single source of truth.

The generated client should always be considered a build artifact, not application code.

I modify the schema.

Prisma regenerates the client.

The generated client should never be edited manually.

---

# Datasource

The datasource defines the database provider.

From my schema:

```prisma
datasource db {
  provider = "postgresql"
}
```

This tells Prisma that PostgreSQL is the underlying database engine.

---

# Using Enums

One feature I used heavily throughout the project is enums.

Example:

```prisma
enum FamilyStatus {
  PENDING
  VERIFIED
  REJECTED
}
```

Instead of storing arbitrary strings, enums allow the application to enforce valid business states.

This improves both type safety and data consistency.

---

# Defining Models

Models represent business entities.

Example:

```prisma
model Family {
  id           BigInt
  publicId     String
  primaryPhone String
  status       FamilyStatus
}
```

During development, I tried to model business concepts first before creating Prisma models.

The model should exist because a business entity exists, not because a screen exists.

---

# Understanding Migrations

Whenever I modify my schema, Prisma must update PostgreSQL to match those changes.

Example:

I add a new model:

```prisma
model Donor {
  ...
}
```

I then create a migration:

```bash
npx prisma migrate dev --name add_donor_module
```

Prisma automatically:

1. Compares the schema to the database.
2. Generates SQL migration files.
3. Applies changes to PostgreSQL.
4. Updates migration history.
5. Generates the Prisma Client.

This process keeps the application and database synchronized.

---

# Generating the Prisma Client

Although migrations often regenerate the client automatically, I can manually generate it whenever needed.

Command:

```bash
npx prisma generate
```

Prisma reads:

```prisma
schema.prisma
```

and generates:

```text
Prisma Client
Model Types
Enums
Queries
```

inside:

```text
src/generated/prisma
```

The generated client becomes the primary way my repositories communicate with PostgreSQL.

---

# Creating the Prisma Adapter

I do not create Prisma clients everywhere in the application.

Instead, I create a single reusable instance.

Example:

```ts
import { PrismaClient } from "../generated/prisma";

export const prisma = new PrismaClient();
```

The application then reuses this instance throughout the repository layer.

This approach centralizes database access and avoids unnecessary connections.

---

# How My Repositories Use Prisma

Example:

```ts
export class FamilyRepository {
  async findById(id: bigint) {
    return prisma.family.findUnique({
      where: { id }
    });
  }
}
```

The repository does not need SQL.

Prisma translates this operation into SQL automatically.

This keeps repositories focused on data access rather than query construction.

---

# My Development Workflow

Whenever I modify the database structure, I follow the same workflow.

## Step 1

Update:

```prisma
schema.prisma
```

Example:

```prisma
model ExpenseCategory {
    ...
}
```

---

## Step 2

Create migration:

```bash
npx prisma migrate dev --name add_expense_category
```

---

## Step 3

Generate Prisma Client:

```bash
npx prisma generate
```

---

## Step 4

Update repositories.

Example:

```text
ExpenseCategoryRepository
```

---

## Step 5

Update services.

Example:

```text
ExpenseCategoryService
```

---

## Step 6

Test the API using Postman.

Verify:

- Validation
- Business rules
- Relationships
- Database updates

---

# Using Prisma Studio

Prisma Studio provides a visual interface for exploring database data.

Launch:

```bash
npx prisma studio
```

This allows me to:

- View records
- Edit data
- Inspect relationships
- Verify migrations
- Debug entity relationships

Before checking PostgreSQL directly, Prisma Studio is often the first tool I use.

---

# Useful Prisma Commands

Initialize Prisma:

```bash
npx prisma init
```

Generate Client:

```bash
npx prisma generate
```

Create Migration:

```bash
npx prisma migrate dev
```

Apply Production Migrations:

```bash
npx prisma migrate deploy
```

Open Prisma Studio:

```bash
npx prisma studio
```

Push Schema Directly:

```bash
npx prisma db push
```

Pull Existing Database Schema:

```bash
npx prisma db pull
```

---

# What I Learned

While developing the Takaful NGO Management System, I learned that Prisma is far more than a query library. It acts as a bridge between my TypeScript application and PostgreSQL while providing type safety, schema management, migrations, and client generation.

I also learned that designing the schema is only one part of database engineering. Maintaining migrations, generating clients, organizing repositories, and following a consistent workflow are equally important.

By combining PostgreSQL, Prisma, repositories, and migrations, I was able to build a database layer that is structured, maintainable, and scalable enough to support the growing complexity of the system.