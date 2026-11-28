# BigInt Serialization Issue

## Problem

While testing the Branch API using postman, I received the following error:

```txt
TypeError: Do not know how to serialize a BigInt
```

![Postman response showing BigInt serialization error while retrieving a branch](../assets/learning-journey/bigInt-serialization-isuue/bigInt%20serialization%20issue.png)


The error occurred when returning a Prisma entity through:

```ts
return res.status(200).json({
  success: true,
  data: branch,
});
```

Even though the database query succeeded, Express failed while generating the JSON response.

---

## Root Cause

Prisma returns `BigInt` fields as JavaScript `bigint` values.

Example:

```ts
{
  id: 1n,
  publicId: "BRN-123",
  name: "Gaza Branch"
}
```

When Express executes `res.json()`, it internally uses `JSON.stringify()`.

Unfortunately, JSON does not support the `bigint` type.

Valid JSON:
``
{ "id": 1 }
``

Invalid JSON:
``
{ "id": 1n }
``

As soon as Express finds a `bigint`, serialization fails and the request crashes.

---

## Simple Solution

Convert every `bigint` to a string before returning the response.

Example:

```ts
JSON.parse(
  JSON.stringify(
    branch,
    (_, value) =>
      typeof value === "bigint"
        ? value.toString()
        : value
  )
);
```

This works, but repeating the conversion in every controller quickly becomes noisy and difficult to maintain.

---

## Professional Solution

Here what I did inside my project: create a reusable serializer utility:

```text
src/common/utils/serializer.ts
```

```ts
export const serialize = <T>(data: T): T =>
  JSON.parse(
    JSON.stringify(
      data,
      (_, value) =>
        typeof value === "bigint"
          ? value.toString()
          : value
    )
  );
```

Usage:

```ts
import { serialize } from "../../../common/utils/serializer.js";

return res.status(200).json({
  success: true,
  data: serialize(branch),
});
```

The same utility works for:

- Branches
- Users
- Families
- Donations
- Projects
- Any future Prisma entity containing `BigInt`

---

![Postman response showing a success response of api/branches/BRN-oooo1 after solving the bigInt serialization issue](../assets/learning-journey/bigInt-serialization-isuue/solve%20bigInt%20serialization%20issue.png)

## Why I Chose The Serialization Approach

I considered changing database identifiers from `BigInt` to `Int` or `UUID`, but my current schema already uses `BigInt` consistently.

Since the actual problem is response serialization rather than data storage, introducing a reusable serializer solves the issue once and keeps the database design unchanged.

---

## Why The File Belongs In `common/utils`

I intentionally placed the serializer in a shared utility location instead of a specific module.

Example:

```text
src/common/utils/serializer.ts
```

instead of:

```text
src/modules/branches/utils/serializer.ts
```

because the problem is not related to branches. It is a generic application-wide concern caused by Prisma and JSON serialization.

Any module can encounter the same issue in the future:

```text
Branches
Users
Families
Donations
Projects
Inventory
```

By placing the serializer inside a shared utility layer, I maintain a single implementation that can be reused across the entire application. That applies DRY principle.

---

## Key Takeaway

Prisma can return `BigInt` values, but `JSON.stringify()` cannot serialize them. The root cause was not the database query, Prisma, or Express itself, but the mismatch between JavaScript's `bigint` type and the JSON specification.

I solved the issue by introducing a reusable serialization utility that automatically converts `bigint` values to strings before sending API responses.