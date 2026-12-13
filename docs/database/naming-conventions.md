# Database Naming Conventions

These conventions describe the names currently declared in [`schema.prisma`](../../prisma/schema.prisma). The Prisma schema is authoritative where an individual declaration differs from a general pattern.

## Models, tables, and columns

- Prisma models use singular `PascalCase` names, such as `FamilyAssessment` and `InventoryTransaction`.
- PostgreSQL table names are explicitly declared with `@@map` and use plural `snake_case`, such as `family_assessments` and `inventory_transactions`.
- Prisma field names generally use `camelCase`. A field maps to a `snake_case` column only when its declaration has `@map`; unmapped fields retain their Prisma spelling in the database.
- Primary entity IDs use `BigInt` with auto-incrementing defaults. Junction models commonly use composite primary keys made from their parent IDs.
- Foreign-key column names follow the exact mappings in the schema. They commonly end in `_id`, while role-specific references may use names such as `created_by`, `distributed_by`, or `created_by_id`.
- Boolean fields use descriptive names such as `isActive`, `hasDisability`, and `mustChangePassword`; their database column names follow any declared `@map`.
- Timestamp fields are named for their purpose, for example `createdAt`, `updatedAt`, `verifiedAt`, and `distributedAt`. Not every table has the same timestamp fields.
- Soft-delete timestamps are declared on `Family`, `Category`, and `Item` as `deletedAt`, mapped to `deleted_at`.

## Keys and relationships

- Single-column and composite primary keys are declared with `@id` and `@@id`.
- Relations and foreign keys exist only where the Prisma model declares `@relation`. Scalar identifiers such as `AuditLog.userId`, `branchId`, and `projectId` are not foreign keys in the current schema.
- Uniqueness is declared with `@unique` or `@@unique`; examples include `Family.publicId`, the `(projectId, parcelTemplateId)` pair, and the `(userSalaryId, month, year)` salary-payment key.
- Referential actions such as `Cascade`, `Restrict`, and `SetNull` are specified on individual relations rather than assumed globally.

## Enums and public identifiers

- Prisma enum types use `PascalCase`; enum values use uppercase `SNAKE_CASE`.
- `CategoryType`, `Unit`, and `ParcelTemplateStatus` map to database enum names with `@@map`. Other enums use their Prisma enum names in the database.
- `Family.publicId` is the only `publicId` field declared in the Prisma schema. The schema does not define a universal public-ID field or a general prefix/sequence convention.
