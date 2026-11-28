# Controller Context (`this`) Loss in Express

## Issue

While testing the `GET /branches` endpoint, I received the following error:

```txt
TypeError: Cannot read properties of undefined (reading 'branchService')
```

The error occurred inside my controller:

```ts
export class BranchController {
  constructor(
    private readonly branchService = new BranchService()
  ) {}

  async findAll(req: Request, res: Response) {
    const branches = await this.branchService.getBranches();

    return res.status(200).json({
      success: true,
      data: branches,
    });
  }
}
```

and my route was defined as:

```ts
router.get("/", branchController.findAll);
```

---

## Initial Assumption

At first, I thought Express would execute:

```ts
branchController.findAll();
```

which would make `this` point to `branchController`.

However, that is not what actually happens.

---

## Root Cause

Express does not execute the method immediately.

Instead, it stores a reference to the function and executes it later when a request arrives.

Conceptually, Express does something similar to:

```ts
const handler = branchController.findAll;

// Later...
handler(req, res);
```

When the method is extracted from the object and stored in a variable, it becomes detached from the original object.

Originally:

```text
branchController
├── branchService
└── findAll()
```

After extracting the method:

```ts
const handler = branchController.findAll;
```

I only have:

```text
handler()
```

The relationship with `branchController` no longer exists.

---

## What Actually Happened

Inside the controller method I wrote:

```ts
this.branchService.getBranches();
```

When Express executed the detached function:

```ts
handler(req, res);
```

JavaScript attempted to resolve:

```ts
this
```

but there was no object associated with the call.

As a result:

```ts
this === undefined
```

Therefore JavaScript effectively evaluated:

```ts
undefined.branchService
```

which produced:

```txt
Cannot read properties of undefined (reading 'branchService')
```

---

## Important Discovery

The problem was **not** that `branchService` was undefined.

The constructor executed correctly:

```ts
constructor(
  private readonly branchService =
    new BranchService()
) {}
```

The `branchService` property existed on the controller instance.

The actual problem was that the controller instance itself was lost because the method was executed without its original object context.

---

## Solution

I converted all controller methods to arrow functions.

Before:

```ts
async findAll(req: Request, res: Response) {
  const branches =
    await this.branchService.getBranches();

  return res.json(branches);
}
```

After:

```ts
findAll = async (
  req: Request,
  res: Response
) => {
  const branches =
    await this.branchService.getBranches();

  return res.json(branches);
};
```

---

## Why Arrow Functions Fixed The Problem

Normal class methods determine `this` based on how they are called.

Example:

```ts
branchController.findAll();
```

In this case:

```ts
this === branchController
```

because `branchController` is the caller.

---

Arrow functions behave differently.

Arrow functions do not create their own `this`.

Instead, they permanently capture the surrounding `this` when they are created.

This means that even if Express later does:

```ts
const handler = branchController.findAll;

handler(req, res);
```

the arrow function already remembers:

```ts
this === branchController
```

Therefore:

```ts
this.branchService
```

continues to work correctly.

>***Note:*** the normal function defintion add the method to the class prototype meaning it can be accessed by all instances created from this class. while using the arrow function means each object would keep its own copy which may consider as memory consumer at some point.  

---

### New Approach

**Functoin-based archeticture**

Controller:

```ts
export const findAll = async (
  req: Request,
  res: Response
) => {
  const branches =
    await branchService.getBranches();

  return res.status(200).json({
    success: true,
    data: branches,
  });
};
```

Route:

```ts
router.get("/", findAll);
```

---

## Why I Refactored

The original class-based architecture was technically correct, but after evaluating the project's requirements I realized that my controllers do not maintain any state.

For example:

```ts
findAll()
create()
update()
deactivate()
```

are simply request handlers.

They receive:

```ts
req
res
```

perform some work and return a response.

 And to be honest this is something I just used to follow from my university studies as I introduced to programming through `java` at firsthand. However I usually notice that many `JS`, `TS`, `NodeJS`, `ExpressJS` developers used to follow the function-based archeticture quite often.

The controller instance itself does not hold meaningful runtime state that needs to persist between requests.
Because of this, creating controller objects and managing method context (`this`) adds complexity without providing significant benefits.

---

## Main Benefit

The biggest advantage of moving to exported functions is simplicity.

Instead of dealing with:

```ts
this
constructor
new
binding
arrow function handlers
```

I can write:

```ts
export const findAll = async (...) => {};
```

and use it directly in routes.

This removes an entire category of bugs related to method context.

---

## Why The Trade-Off Makes Sense For This Project

My project is an Express + TypeScript + Prisma backend organized using:

```text
Controller
→ Service
→ Repository
→ Prisma
```

I already separate business logic into services and data access into repositories.

Because the service layer encapsulates the application's behavior, the controller's responsibility is only to:

```text
Receive request
→ Call service
→ Return response
```

In this situation, a controller object provides very little additional value.

Using exported functions keeps the codebase smaller and easier to reason about while preserving the same layered architecture.

---

## Final Decision

I decided to keep the layered architecture inside each module:

```text
Controller
→ Service
→ Repository
→ Prisma
```

but implement controllers, services, and repositories using exported functions where appropriate rather than classes.

Example:

```ts
export const findAll = async (...) => {};
```

This approach better matches the stateless nature of Express request handlers, reduces boilerplate, eliminates `this` binding issues, and keeps the codebase easier to maintain as the project grows to multiple modules.

---

## Understanding Why Routes Do Not Use `()`

This route is correct:

```ts
router.get("/", branchController.findAll);
```

because I am passing a function reference.

I am telling Express:

```text
Here is the function.
Call it later when a request arrives.
```

---

This route would be wrong:

```ts
router.get("/", branchController.findAll());
```

because it immediately executes the method while the application is starting instead of waiting for an HTTP request.

Express expects:

```ts
(req, res) => {}
```

not the result of executing the function.

---

## Key Lessons Learned

### Function Reference

```ts
branchController.findAll
```

means:

```text
Pass the function itself.
Do not execute it.
```

---

### Function Execution

```ts
branchController.findAll()
```

means:

```text
Execute the function immediately.
```

---

### Root Cause

The controller method was passed to Express as a callback.

Express stored a reference to the method and executed it later without the original controller object.

Because a normal class method relies on `this`, the method lost access to the controller instance and `this` became `undefined`.

As a result:

```ts
this.branchService
```

caused:

```txt
Cannot read properties of undefined (reading 'branchService')
```

---
