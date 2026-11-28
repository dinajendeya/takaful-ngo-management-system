# Type Augmentation & Express Request Extension

## Why I Needed Type Augmentation

After introducing JWT authentication, I wanted to attach the authenticated user to every request after the token was successfully verified.

Inside my authentication middleware I wanted to do:

```ts
req.user = authUser;
```

where:

```ts
authUser: AuthUser
```

contains information such as:

```ts
{
  id: "123",
  email: "admin@test.com",
  role: "ADMIN"
}
```

However, TypeScript immediately complained:

```txt
Property 'user' does not exist on type 'Request'
```

This happened because Express does not know anything about my custom `user` property.

By default, Express only knows its own built-in properties such as:

```ts
req.body
req.params
req.query
req.headers
```

and therefore TypeScript correctly rejected:

```ts
req.user
```

---

## What Is Type Augmentation?

Type augmentation means extending an existing type that I do not own.

In this case, Express already provides a `Request` interface and I wanted to add additional fields to it without modifying Express source code.

Conceptually, I wanted TypeScript to think that Express originally looked like this:

```ts
interface Request {
  body: unknown;
  params: unknown;
  query: unknown;

  user?: AuthUser;
}
```

even though Express does not actually define `user`.

---

## Implementation

I created:

```text
src/common/types/express.d.ts
```

```ts
import { AuthUser } from "./auth-user";

declare global {
  namespace Express {
    interface Request {
      user?: AuthUser;
    }
  }
}

export {};
```

---

## Why `.d.ts`?

A `.d.ts` file is a TypeScript declaration file.

Unlike a normal `.ts` file:

```ts
user.ts
```

which generates JavaScript, a declaration file only provides type information.

It exists purely for the TypeScript compiler.

No JavaScript code is produced.

I used a declaration file because I was not creating runtime behavior. I was only teaching TypeScript about additional types.

---

## Why `express.d.ts`?

The file name is a convention.

I was extending Express types, so naming it:

```text
express.d.ts
```

immediately communicates its purpose.

When another developer sees the file, they know it contains Express-specific type declarations or augmentations.

---

## Understanding the Syntax

### `declare global`

```ts
declare global {
}
```

This tells TypeScript:

> I want to add something to globally available types.

Without it, the changes would remain local to the file instead of affecting the entire application.

---

### `namespace Express`

```ts
namespace Express {
}
```

Express type definitions are organized under the `Express` namespace.

Inside that namespace already exist types such as:

```ts
Express.Request
Express.Response
Express.Application
```

I specifically wanted to modify:

```ts
Express.Request
```

---

### `interface Request`

```ts
interface Request {
  user?: AuthUser;
}
```

This is where TypeScript's declaration merging happens.

Express already defines a `Request` interface.

By declaring another interface with the same name, TypeScript automatically combines them.

Conceptually:

```ts
interface Request {
  body: unknown;
}
```

+

```ts
interface Request {
  user?: AuthUser;
}
```

becomes:

```ts
interface Request {
  body: unknown;
  user?: AuthUser;
}
```

---

## Why `user?`

```ts
user?: AuthUser;
```

The property is optional because not every request is authenticated.
Making the property optional accurately reflects reality.

---

## Why `export {}`?

At the bottom of the file I added:

```ts
export {};
```

This file does not export anything useful.

Instead, its purpose is to tell TypeScript:

```text
Treat this file as a module.
```

TypeScript requires global augmentations to be declared inside a module.

Without:

```ts
export {};
```

TypeScript may produce errors related to global scope augmentation.

---

## AuthUser Type

I introduced a dedicated type:

```ts
export interface AuthUser {
  id: string;
  email: string;
  role: UserRole;
}
```

This provides a single source of truth for the authenticated user throughout the application.

The same type is used by:

- JWT generation
- JWT verification
- Authentication middleware
- Authorization middleware
- Controllers
- Services

---

## Result

After augmentation, TypeScript understands:

```ts
req.user
```

everywhere in the application.

Authentication middleware can safely do:

```ts
req.user = authUser;
```

and later controllers or services can access:

```ts
req.user?.id
req.user?.email
req.user?.role
```

without TypeScript errors.

---

## Key Takeaway

I did not modify Express itself. Instead, I taught TypeScript that Express requests in my application contain an additional property called `user`.

By using declaration merging inside an `express.d.ts` file, I extended the built-in Express `Request` interface in a type-safe way, allowing my authentication and authorization layers to share a strongly typed authenticated user object across the entire application.