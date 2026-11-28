## `var`, `let`, and `const`

While building the auth module, especially services like `refreshing()`, `resetPassword()`, and `login()`, I took time to understand when to use `var`, `let`, and `const` properly. Modern TypeScript projects follow a simple rule: `const` by default, `let` when reassignment is needed, and `var` should be avoided completely.

### `var`

`var` is the old JavaScript way of declaring variables. It has several issues that caused many bugs in older codebases.

#### First, it ignores block scope:

```ts
if (true) {
  var name = "Mahmoud";
}

console.log(name);
```

Output:
``
Mahmoud
``. The variable leaks outside the block.

#### Second, it allows redeclaration:

```ts
var age = 20;
var age = 30;
```

This is valid and can introduce subtle bugs.

#### Third, it has a hoisting behavior:

```ts
console.log(name);

var name = "Mahmoud";
```

Output:
``
undefined
``

Instead of throwing an error, JavaScript silently moves the declaration to the top of the scope. as you can see, modern codebases avoid `var` entirely because of these behaviors.

---

### `let`

`let` was introduced in ES6 to solve many of `var`'s problems.

Unlike `var`, ***it respects block scope:***

```ts
if (true) {
  let count = 5;
}

console.log(count);
```

Output:
``
ReferenceError
``

`let` also ***prevents redeclaration:***

```ts
let count = 0;
let count = 1;
```

This throws an error.

***Its main purpose is allowing reassignment:***

```ts
let retries = 0;

retries++;
```

This makes it the correct choice whenever a variable's value needs to change during execution.

A practical example from my auth module is:

```ts
let tokenUser: AuthUser;

try {
  tokenUser = verifyRefreshToken(data.refreshToken);
} catch {
  throw new Error("invalid token");
}
```

The variable is declared first and receives its value later, which is a valid use case for `let`.

---

### `const`

`const` is my default choice in modern TypeScript development.

One **common misconception** is that `const` makes data immutable. What it actually **prevents** is **reassignment of the reference**.

Example:

```ts
const user = { firstName: "Mahmoud" };
```

This is valid:

```ts
user.firstName = "Ahmed";
```

because the object reference did not change.

However:

```ts
user = {};
```

throws an error because it attempts to assign a new reference.

This behavior makes `const` perfect whenever the variable itself should never point to a different value.

Examples from my auth module:

```ts
const existingUser = await authRepository.findById(parsedId);
```

```ts
const hashedCurrentToken = hashRefreshToken(data.refreshToken);
```

```ts
const newRefreshToken = signRefreshToken(authUser);
```

```ts
const newAccessToken = signAccessToken(authUser);
```

None of these variables are reassigned later, so `const` clearly communicates intent and prevents accidental modifications.

---

### My Rule Going Forward

I follow this rule in all new TypeScript code:

- Use `const` by default.
- Use `let` only when reassignment is actually required.
- Never use `var`.
