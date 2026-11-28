# Synchronous and Asynchronous Programming in Node.js

While building my authentication module, implementing login, refresh tokens, password hashing, JWT verification, repositories, and services, I realized that understanding asynchronous programming is one of the most important skills for a backend developer. Lately, I understood the entire story behind callbacks, promises, async/await, the event loop, libuv, threads, queues, and the call stack.

---

# The Fundamental Problem

A computer executes instructions one after another.

```ts
console.log("A");
console.log("B");
console.log("C");
```

Output:

```text
A
B
C
```

This is called **synchronous execution**, the next line cannot start until the current line finishes which works perfectly for fast operations.
**However, many backend operations are slow:**

- Database queries.
- API calls.
- File system operations.
- Password hashing.
- Network communication.

For example:

```ts
const user = await authRepository.findById(id);
```

The database might need several milliseconds or even seconds.

If Node.js paused the entire application until the database responded, every incoming request would be blocked.

To solve this problem, JavaScript introduced asynchronous programming.

---

# Synchronous Programming

In synchronous programming, each operation waits for the previous operation to finish.

```ts
const user = getUser();
const branch = getBranch(user.branchId);

console.log(branch.name);
```

Execution order:

```text
Get User
↓
Get Branch
↓
Print Branch
```

Everything happens sequentially.

The program cannot continue until the current operation finishes.

---

# Asynchronous Programming

Asynchronous programming allows Node.js to start a task and continue doing other work while waiting for the result.

Conceptually:

```text
Start Database Query
↓
Continue Processing Other Requests
↓
Database Finishes
↓
Resume Execution
```

This is what allows a Node.js server to handle many requests simultaneously without blocking.

---

# Threads

A thread is a sequence of instructions being executed by the CPU.

Example:

```text
Instruction 1
↓
Instruction 2
↓
Instruction 3
```

JavaScript itself runs on a single main thread.

This is why people say:

```text
Node.js is single-threaded.
```

However, this statement is only partially true.

JavaScript execution is single-threaded, but Node.js uses additional systems such as libuv, operating system APIs, databases, and worker threads to perform slow tasks outside the main thread.

---

# Callbacks

The original solution to asynchronous programming was the callback function.

A callback is simply a function passed to another function to be executed later.

Example:

```ts
function greet(callback: () => void) {
  callback();
}

greet(() => console.log("Hello"));
```

The callback is:

```ts
() => console.log("Hello")
```

Meaning:

> Execute this function later when needed.

---

# Callback Examples in My Project

Express routes use callbacks:

```ts
router.post("/login", authController.login);
```

The controller is a callback.

Middleware is a callback:

```ts
router.get("/me", authenticate, authController.me);
```

Both:

```ts
authenticate
authController.me
```

are callbacks executed by Express at the appropriate time.

---

# Callback Hell

As applications become complex, callbacks become difficult to maintain.

Example:

```ts
getUser(id, user => {
  getBranch(user.branchId, branch => {
    getManager(branch.managerId, manager => {
      getPermissions(manager.id, permissions => {
        console.log(permissions);
      });
    });
  });
});
```

This creates a deeply nested structure known as:

```text
Callback Hell
```

or:

```text
Pyramid of Doom
```

Promises were created to solve this problem.

---

# Promises

A Promise represents a value that will exist in the future.

When I call:

```ts
const user = authRepository.findById(id);
```

I may not immediately have the user.

Instead, I receive:

```ts
Promise<User | null>
```

A Promise can be thought of as a future result.

I often use this mental model:

```text
Promise = the package
Actual value = package contents
```

The Promise exists immediately, but its value may not be available yet.

---

# Promise States

Every Promise has three states.

### Pending

The work is still running.

```text
Database query executing...
```

---

### Fulfilled

The operation completed successfully.

```text
User found.
```

---

### Rejected

The operation failed.

```text
Database error.
```

---

# Using Promises

Before async/await, Promises were commonly handled using `.then()` and `.catch()`.

```ts
authRepository
  .findById(id)
  .then(user => console.log(user))
  .catch(error => console.error(error));
```

This was much cleaner than nested callbacks, but still needs some polishing.

---

# Why Database Operations Return Promises

Consider:

```ts
prisma.user.findUnique(...)
```

Prisma must:

1. Build a query.
2. Send it to the database.
3. Wait for the response.
4. Parse the result.
5. Return data.

This takes time.

Therefore Prisma returns:

```ts
Promise<User | null>
```

instead of:

```ts
User | null
```

---

# async Functions

When a function is marked as `async`:

```ts
async function getUser() {
  return "Mahmoud";
}
```

it automatically returns a Promise.

Even though I returned:

```ts
"Mahmoud"
```

JavaScript treats it as:

```ts
Promise.resolve("Mahmoud");
```

Therefore:

```ts
const user = getUser();
```

actually produces:

```ts
Promise<string>
```

not:

```ts
string
```

---

# await

`await` extracts the actual value from a Promise.

Without await:

```ts
const user = authRepository.findById(id);
```

Type:

```ts
Promise<User | null>
```

With await:

```ts
const user = await authRepository.findById(id);
```

Type:

```ts
User | null
```

I like this mental model:

```text
Promise = unopened package
await = open the package and see its content
```

---

# Why Not Simply Return The Promise?

This question confused me when I first started backend development.

Consider:

```ts
const user = authRepository.findById(id);

console.log(user.isActive);
```

This fails because:

```ts
user
```

is still a Promise.

Promises do not contain properties like:

```ts
isActive
email
firstName
```

The actual value is not available yet.

Using:

```ts
await authRepository.findById(id);
```

waits until the Promise resolves and gives me the real user object.

---

# Why Some Functions Do Not Need await

In my project:

```ts
const authUser = verifyRefreshToken(token);
```

does not require `await`. But, why?

Because JWT verification is synchronous.

It:

```text
Decode token
↓
Verify signature
↓
Return payload
```

There is no database query, network communication, filesystem operation, or worker thread involved.

The result is available immediately.

---

# setTimeout

`setTimeout()` schedules work to happen later.

Example:

```ts
setTimeout(() => {
  console.log("Hello");
}, 3000);
```

Meaning:

> Do not execute before 3 seconds pass.

Many developers incorrectly think it means:

> Execute exactly after 3 seconds.

**That is not true.** It means:

> Execute after at least 3 seconds when the Event Loop becomes available.

---

# A Famous Example

```ts
console.log("A");

setTimeout(() => {
  console.log("B");
}, 0);

console.log("C");
```

Output:

```text
A
C
B
```

Even though the timeout is zero.

This example demonstrates how the Event Loop works.

---

# The Call Stack

The Call Stack contains the functions currently executing.

Example:

```ts
function a() {
  b();
}

function b() {
  c();
}

function c() {
  console.log("Hello");
}

a();
```

Call Stack:

```text
a()
↓
b()
↓
c()
```

After `c()` finishes:

```text
b()
```

After `b()` finishes:

```text
a()
```

Then the stack becomes empty.

Only one stack frame executes at a time.

This is why JavaScript execution is single-threaded.

---

# Queues

When asynchronous operations finish, their callbacks do not execute immediately.

Instead, they wait inside a queue.

Think of a queue as:

```text
Completed work waiting room
```

The Event Loop moves tasks from the queue to the Call Stack only when the Call Stack becomes empty.

---

# The Event Loop

The Event Loop is the scheduler that coordinates asynchronous execution.

Conceptually:

```text
Is the Call Stack empty?
↓
Yes
↓
Check queues
↓
Move next task to Call Stack
↓
Execute
↓
Repeat forever
```

This process runs continuously for the entire lifetime of a Node.js application.

---

# A Practical Example

```ts
console.log("A");

setTimeout(() => {
  console.log("B");
}, 0);

console.log("C");
```

Execution:

```text
Print A
↓
Register Timer
↓
Print C
↓
Call Stack Empty
↓
Event Loop Executes Timer
↓
Print B
```

Output:

```text
A
C
B
```

---

# Microtasks and Macrotasks

Node.js maintains multiple queues. Important ones include:

### Microtask Queue

Used by:

```ts
Promise.then()
await
```

---

### Macrotask Queue

Used by:

```ts
setTimeout()
setInterval()
```

---

Example:

```ts
setTimeout(() => console.log("Timer"), 0);

Promise.resolve().then(() => {
  console.log("Promise");
});
```

Output:

```text
Promise
Timer
```

because microtasks execute before macrotasks.

---

# libuv

libuv is the C library that powers Node.js asynchronous operations.

Node.js is essentially:

```text
V8 Engine
+
libuv
```

V8 executes JavaScript.

libuv handles:

- Timers.
- Networking.
- File system operations.
- Worker thread pool.
- Event Loop implementation.

Without libuv, Node.js would not be able to perform non-blocking operations.

---

# Worker Threads and libuv Thread Pool

Some operations are computationally expensive.

Example:

```ts
await bcrypt.hash(password, 12);
```

Hashing a password may take significant CPU time.

Instead of blocking the JavaScript thread, libuv sends the work to its thread pool.

Flow:

```text
JavaScript Thread
↓
libuv Thread Pool
↓
Hash Password
↓
Promise Resolves
↓
Execution Continues
```

This is one of the few cases where actual additional threads are involved.

---

# Request Flow Inside My Auth Module

Example:

```ts
const user = await authRepository.findByRefreshToken(tokenHash);
```

What happens:

```text
HTTP Request Arrives
↓
Start Database Query
↓
Database Works
↓
JavaScript Handles Other Requests
↓
Database Responds
↓
Promise Resolves
↓
Event Loop Resumes Function
↓
Continue Authentication Logic
```

This is the reason Node.js remains responsive even while handling thousands of simultaneous requests.

---

# My Mental Models

### Callback

```text
Call me when you're done.
```

---

### Promise

```text
I promise to give you a value later.
```

---

### async

```text
This function returns a Promise.
```

---

### await

```text
Pause this async function and give me the Promise's value when ready.
```

---

### Call Stack

```text
Where JavaScript executes functions.
```

---

### Queue

```text
Where completed asynchronous work waits.
```

---

### Event Loop

```text
The scheduler that moves queued work to the Call Stack.
```

---

### libuv

```text
The engine behind Node.js asynchronous capabilities.
```

---

### Thread

```text
A sequence of instructions executed by the CPU.
```

---

# My Final Understanding

As a backend developer, I now think about asynchronous programming in layers.

The Call Stack executes JavaScript. Slow operations are delegated to databases, operating system APIs, networking subsystems, or libuv worker threads. Their results are represented as Promises. The Event Loop continuously checks for completed work and schedules continuations back onto the Call Stack. `async` functions produce Promises, and `await` unwraps their values when they become available. This architecture allows Node.js to remain fast, responsive, and highly concurrent while still writing code that feels almost synchronous.