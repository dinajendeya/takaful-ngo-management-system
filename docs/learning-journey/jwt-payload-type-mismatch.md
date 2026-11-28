# JWT Payload Type Mismatch Issue

## Problem

While implementing the authentication flow and generating JWT access tokens, TypeScript reported the following errors:

```txt
Type '"USER"' is not assignable to type 'PrincipalType'
```

![VS Code type error showing a string literal being assigned to the PrincipalType enum instead of using PrincipalType.USER](../assets/learning-journey/jwt-payload-type-mismatch/Principle-user-type-mismatch.png)
*Figure 1. TypeScript compiler error indicating that the JWT payload attempted to assign the string literal `"USER"` to the `type` property while the `AuthUser` contract required a `PrincipalType` enum value.*

and

```txt
Type 'bigint | null' is not assignable to type 'string | null'
```

![VS Code type error showing a Prisma bigint branchId being assigned to a JWT payload property that expects a string](../assets/learning-journey/jwt-payload-type-mismatch/bigInt-string-type-mismatch.png)

*Figure 2. Type mismatch between Prisma's `bigint | null` branch identifier and the `AuthUser` contract which expects `string | null`. The issue was resolved by converting the value using `user.branchId?.toString() ?? null` before generating the JWT payload.*

The error occurred while building the JWT payload:

```ts
const accessToken = signAccessToken({
  id: user.id.toString(),
  email: user.email,
  role: user.role,
  type: "USER",
  branchId: user.branchId,
});
```

---

## Root Cause

This was not a runtime problem. The application was not crashing during execution.

Instead, this was a TypeScript compile-time type mismatch.

My `AuthUser` interface defined the JWT payload contract as:

```ts
export interface AuthUser {
  id: string;
  email: string;
  type: PrincipalType;
  role?: UserRole;
  branchId?: string | null;
}
```

However, I was attempting to provide:

```ts
type: "USER"
```

which is a string literal rather than a `PrincipalType` enum member.

I was also attempting to provide:

```ts
branchId: user.branchId
```

where Prisma returns:

```ts
bigint | null
```

while my interface expected:

```ts
string | null
```

---

## Why TypeScript Rejected It

### Problem 1: Enum vs String

My interface expected:

```ts
type: PrincipalType;
```

Valid:

```ts
type: PrincipalType.USER
```

Invalid:

```ts
type: "USER"
```

Although both represent the same value at runtime, TypeScript treats them as different types.

---

### Problem 2: BigInt vs String

My Prisma schema contains:
``
branchId BigInt?
``

Therefore Prisma returns:

```ts
bigint | null
```

For example:
``
5n
``

However the JWT payload contract expected:

```ts
string | null
```

Example:
``
"5"
``

TypeScript correctly prevented assigning incompatible types.

---

## Solution

I updated the payload generation to match the `AuthUser` contract exactly:

```ts
const accessToken = signAccessToken({
  id: user.id.toString(),
  email: user.email,
  role: user.role,
  type: PrincipalType.USER,
  branchId: user.branchId?.toString() ?? null,
});
```

---

## Understanding The Fix

### Enum Fix

Before:

```ts
type: "USER"
```

After:

```ts
type: PrincipalType.USER
```

I now provide the actual enum member required by the interface.

---

### BigInt Fix

Before:

```ts
branchId: user.branchId
```

Type:

```ts
bigint | null
```

---

After:

```ts
branchId: user.branchId?.toString() ?? null
```

Type:

```ts
string | null
```

which matches the JWT payload contract.

---

## Understanding `?.`

The optional chaining operator:

```ts
user.branchId?.toString()
```

means:

```ts
if (user.branchId !== null &&
    user.branchId !== undefined) {
  return user.branchId.toString();
}
```

otherwise:

```ts
undefined
```

---

## Understanding `??`

The nullish coalescing operator:

```ts
value ?? fallback
```

means:

```ts
if (value === null || value === undefined)
  return fallback;
```

otherwise return the value itself.

---

Example:

```ts
user.branchId = 5n;
```

Result:

```ts
"5"
```

---

Example:

```ts
user.branchId = null;
```

Result:

```ts
null
```

---

## Why I Did Not Use The Serializer

I had previously solved a serialization issue using:

```ts
serialize(...)
```

Documented in:
[``
learning-journey/bigint-serialization-issue.md
``]("./bigInt-serialization-issue.md")

Initially I considered using the serializer here as well.

However, the two issues are fundamentally different.

---

## BigInt Serialization Issue

The serializer was created to solve a runtime problem:

```txt
TypeError: Do not know how to serialize a BigInt
```

The application executed successfully, but Express crashed when `JSON.stringify()` attempted to serialize a `bigint`.

This happened during runtime.

---

## JWT Payload Type Mismatch

The JWT issue occurred before the application could even run. TypeScript detected an invalid assignment while compiling:

```txt
bigint is not assignable to string
```

and

```txt
"USER" is not assignable to PrincipalType
```

This is a compile-time type-checking problem.

No amount of runtime serialization can fix a compile-time type mismatch.

---

## Why `toString()` Was The Better Solution

The JWT payload is intended to be JSON-safe from the moment it is created.

JWT payloads should contain values such as:

```ts
string
number
boolean
null
```

rather than Prisma-specific types like:

```ts
bigint
```

Converting values explicitly during payload creation:

```ts
id: user.id.toString(),
branchId: user.branchId?.toString() ?? null,
```

ensures that the payload matches the contract defined by `AuthUser` and remains safe for JWT generation and transmission.

---

## Key Takeaway

The serializer solves runtime JSON serialization failures caused by `bigint` values inside API responses.

The JWT payload issue was a compile-time TypeScript problem caused by mismatched types between Prisma entities and the `AuthUser` contract.

The correct fix was not serialization but explicitly converting Prisma values into the types expected by the JWT payload model before creating the token.