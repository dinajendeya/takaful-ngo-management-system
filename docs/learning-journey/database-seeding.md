# Database Seeding: Building a Realistic Simulation Engine

## The Problem: The "Empty Database" Nightmare

When I first started building the Takaful NGO Management System, every time I reset my database (which was often, during early development), I was left staring at a completely empty interface. 

If I wanted to test the Distribution module, I had to manually create a Branch, create a User, create a Family, create a Parcel Template, create a Project, allocate inventory, and *then* try to distribute. It took 15 minutes of clicking around just to test one line of code.

I realized I needed a way to instantly populate my database with thousands of realistic records. I needed **Seeding**.

## What is Database Seeding?

Seeding is the process of providing initial data to a database. It is code that populates your tables so that your application isn't empty when you start it up.

### Why do we need it?
1. **Testing:** You cannot test a complex query (like calculating the total ledger balance of a project) if there is no ledger data.
2. **Frontend Development:** The frontend team needs a fully populated API to build dashboards, tables, and charts.
3. **Demonstration:** When I show this project to stakeholders or interviewers, an empty database looks like an unfinished project. A database with 10,000 distribution records looks like a live system.

## My Modular Seeding Strategy

I learned very quickly that putting all the seed logic into one giant `seed.ts` file is a terrible idea. It becomes 1,000 lines of unreadable spaghetti code. 

Instead, I adopted a **Modular Monolith** approach. I created a `prisma/seeds/` directory where every domain gets its own file:

```text
prisma/
├── schema.prisma
└── seeds/
    ├── index.seed.ts       <-- The Orchestrator
    ├── branch.seed.ts
    ├── user.seed.ts
    ├── catalog.seed.ts
    ├── family.seed.ts
    ├── project.seed.ts
    └── inventory.seed.ts
```

### The Orchestrator (`index.seed.ts`) & The Critical Order of Operations
This is the entry point. It imports all the individual seed files and runs them **in a strict order**. You cannot seed Users before Branches, and you cannot fund Project Accounts before the Projects themselves are created. 

I order my seeds by dependency:
1.  **Base:** Branches and Users.
2.  **Dependencies:** Catalog, Parcels, and Salaries.
3.  **Entities:** Families and Projects.
4.  **Financials:** Accounts and Project Funds.
5.  **Inventory:** Allocating parcels into the funded projects.

```typescript
import { prisma } from "../../src/lib/prisma.js";
import { seedBranches } from "./branch.seed.js";
// ... other imports

const main = async () => {
  console.log("🌱 Starting database seed...");
  await seedBranches(prisma);
  await seedUsers(prisma);
  await seedSalaries(prisma);
  await seedCatalog(prisma);
  await seedParcels(prisma);
  await seedFamilies(prisma);
  await seedProjects(prisma);
  await seedFinancial(prisma); // Funds the projects
  await seedInventory(prisma); // Allocates stock to the funded projects
  console.log("✅ Seeding completed successfully.");
};

### The Single Command
To run all of this with one single command, I configured my `package.json` to tell Prisma where my orchestrator lives:
```json
"prisma": {
  "seed": "tsx prisma/seeds/index.seed.ts"
}
```
Now, whenever I run `npx prisma db seed`, it executes the entire pipeline.

## The Secret: Using the Shared Prisma Client

Notice in my orchestrator that I import `prisma` from `src/lib/prisma.js`? I pass that same `prisma` instance into every single seed function (`seedBranches(prisma)`).

This is crucial. If every seed file created its own `new PrismaClient()`, I would have 7 different database connections opening and closing. By passing the single shared instance, I ensure a stable, fast connection throughout the entire seeding process.

## The "Brilliant Seed" Tricks

Over time, my seed scripts evolved from simple hardcoded arrays into a complex simulation engine. Here are the tricks I used to make the data brilliant:

### 1. Idempotency & The `upsert` Magic
If I run `npx prisma db seed` twice, it should not crash with "Unique Constraint Violation". 
I use `upsert` for core entities that have a unique identifier (like a Branch `name` or a Category `name`). 
```typescript
await prisma.branch.upsert({
  where: { name: branch.name },
  update: { address: branch.address },
  create: branch,
});
```
If the branch exists, it updates it. If it doesn't, it creates it. This means I can safely run my seed script 100 times a day without breaking my database.

### 2. Generating Unique Data with `randomUUID()`
For tables like `Family` or `Donor`, the primary key is auto-incremented, but there are other unique fields (like `email` or `publicId`). 
If I hardcode `email: "test@test.com"`, the seed will crash on the second run. I use `randomUUID()` from Node's crypto module to generate infinite unique data:
```typescript
import { randomUUID } from "node:crypto";
const email = `user-${randomUUID()}@takaful.org`;
```

### 3. The "Audit Backfill" Trick
This is one of my favorite tricks in the Catalog seed. I needed to ensure that every Category and Item had an AuditLog. But what if the item already existed from a previous seed run?
Instead of just skipping it, my seed actually checks if the audit log exists. If it's missing, it *backfills* it:

```typescript
if (existing) {
  const existingAudit = await tx.auditLog.findFirst({ where: { entityType: "ITEM", entityId: existing.id } });
  if (!existingAudit) {
    await recordAudit({ action: "CREATE", entityId: existing.id, newValues: existing }, tx);
  }
  continue; // Skip creation, but audit is now fixed
}
```
This guarantees 100% compliance for my financial/inventory tracking, even if the database was tampered with manually.

### 4. Algorithmic Distribution (The Inventory Seed)
My `inventory.seed.ts` doesn't just hardcode stock. It uses an algorithm to split project targets across multiple warehouses (e.g., 60% to Rafah, 40% to Khan Younis). It even uses rounding math to ensure no parcels are "lost" in the fractions. 

### 5. Using Production Services in the Seed
In my Inventory seed, I actually import and call my real `createAllocation` service function to move stock from the warehouse to the project. This ensures my seed data generates real `InventoryTransaction` audit logs, proving my production code works exactly as intended.

### 6. The "Simulated Ledger" Consistency
The ultimate test of a good seed script is consistency across multiple modules. When I seeded the Financial module, I didn't just insert a balance. I used my actual production logic to ensure every adjustment, expense, and salary payment was strictly reflected in the ledger. For example, when the seed funds a project, it calculates the available balance of the bank account before allowing the transaction, ensuring the simulated reality is mathematically flawless:

```typescript
// Inside financial.seed.ts
const available = await accountRepository.calculateAvailableForAllocation(account.id, tx);
if (available.lessThan(allocationAmount)) {
  throw new Error(`Insufficient ${currency} funds to allocate to "${project.name}".`);
}
```

By verifying the ledger balance before inserting the seed transaction, I guarantee that my application's financial reporting will never show negative balances or corrupted data during development.

## Conclusion
Seeding is not just about creating dummy data. It is about engineering a simulated reality. A great seed script becomes a living piece of documentation that proves your database schema can handle the complexities of a real NGO operating in Gaza.
