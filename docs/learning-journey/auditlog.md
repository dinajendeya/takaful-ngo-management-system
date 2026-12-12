Building an Immutable, Scoped Audit System

When I first started designing the audit system, I had to change my mindset. I stopped thinking about it as a "feature" and started thinking about it as a **legal ledger**. 

In an NGO management system, trust is everything. Donors trust us with money, beneficiaries trust us with aid, and managers trust us with data. If someone alters a financial record, or if a Branch Manager accidentally (or maliciously) sees another branch's donor list, the system has failed. 

Here is how I built an audit system with a security-first mindset, focusing on immutability, strict scoping, and performance.

---

### 1. The Audit Mindset: Write-Once, Read-Only
My first major architectural decision was that **audit logs are immutable**. They are historical facts. You cannot edit a fact; you can only record a new one.

To enforce this at the architecture level, my `audit` module only contains a **`list` function**. There are no `POST`, `PUT`, or `DELETE` routes for audits. The only way an audit is created is internally by the system, and the only way a user interacts with it is by viewing it. If an Admin makes a mistake, they can't delete the log; they have to make a new action, which creates a new log. The history is permanent.

### 2. Centralized Recording & Transactional Integrity
I knew that if I let developers write `prisma.auditLog.create` in every service file, mistakes would happen. Someone would forget to pass the `tx` client, or they would forget to sanitize a password.

To prevent this, I built a single utility: `src/common/utils/audit.ts`. 
The critical part of this utility isn't just that it saves the log; it's that **it accepts the Prisma Transaction Client (`tx`)**. 

```typescript
export const recordAudit = async (
  data: AuditData,
  tx: Prisma.TransactionClient | typeof prisma = prisma,
) => {
  // ... sanitization of passwords/tokens ...
  await tx.auditLog.create({ data: { ... } });
};
```

**The security benefit:** By passing `tx`, the audit log is written in the *exact same atomic transaction* as the business logic. If a financial transfer fails halfway through, the database rolls back. The money doesn't move, **and the audit log disappears with it**. We never have "ghost logs" for actions that didn't actually happen.

### 3. Deep Snapshots: The "Before" and "After"
A log that says `User 5 updated Transaction 10` is useless. I needed to know exactly *what* changed. 

I designed the schema to hold `oldValues` and `newValues` as JSON. But I took it a step further. For complex financial transfers, I didn't just log the transaction; I used Promise.all to take a snapshot of the source account, the destination account, and the project fund *before* and *after* the mutation.

```typescript
const [updatedSourceAccount, updatedDestinationAccount, updatedProjectFund] = await Promise.all([
  data.sourceAccountId ? financialAccountSnapshot(data.sourceAccountId, tx) : null,
  // ...
]);

await recordAudit({
  entityType: AuditEntityType.FINANCIAL_TRANSACTION,
  oldValues,
  newValues: { sourceAccount: updatedSourceAccount, /* ... */ },
}, tx);
```
**The appliance:** If an auditor asks, "What was the balance of Account A before this transfer?", the answer is permanently recorded in the JSON snapshot. We don't have to guess based on current data.

### 4. The Core Security: Strict Row-Level Scoping (RLS)
This is where the real security lives. The `list` function in my service layer is not a simple database query. It is a security gate.

I built an array of Prisma `WhereInput` conditions. Depending on the user's role, I push a **strict condition** into that array. 
*   **Finance Manager** -> `entityType: { in: [financial types] }`
*   **Branch Manager** -> `branchId: requestUser.branchId`
*   **Project Manager** -> `projectId: { in: managedProjects }`

Then, I combine these with the user's query filters using **`{ AND: conditions }`**.

```typescript
const filters: Prisma.AuditLogWhereInput = conditions.length > 0 
  ? { AND: conditions } 
  : {};
```

**Why `AND` is critical:** If a Branch Manager maliciously tries to query `?branchId=BranchB` (which they don't own), the query becomes: `AND: [{ branchId: BranchA }, { branchId: BranchB }]`. The database returns zero results. The scope is absolute; it cannot be bypassed by URL parameters. If an unauthorized role (like an HR manager) hits the endpoint, the `default` case throws a `403 Forbidden` immediately.

### 5. Performance: Indexing for Scale
I knew the `AuditLog` table would grow to millions of rows. If an Admin filters by date, or a Project Manager fetches their logs, a full table scan would destroy performance.

I added targeted indexes directly in my Prisma schema. I didn't just index everything; I indexed the exact columns used in my RLS scoping and filtering:
*   `@@index([branchId])` and `@@index([projectId])` for manager scoping.
*   `@@index([entityType, entityId])` for looking up specific entity history.
*   `@@index([createdAt])` for date-range filtering.

**The appliance:** The database can jump straight to the relevant rows, keeping the API fast even as the audit history grows.

### 6. Realistic Seed Data
Finally, to test this entire flow, I integrated the audit recorder directly into my seed scripts. I made it idempotent by checking if an audit already exists for the entity before creating one. This ensured my development environment had a realistic, populated audit trail without duplicating records every time I ran `prisma db seed`.

**Conclusion:**
This module taught me that security isn't just about who can log in; it's about **what they can see, what they can change, and what they can hide**. By enforcing immutability, atomic transactions, deep snapshots, and strict `AND`-based RLS scoping, I built an audit system that acts as a true, unbreakable ledger for the organization.