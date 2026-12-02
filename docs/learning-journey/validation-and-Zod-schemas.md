# Validation, Zod, DTOs, and Prisma Types in My Takaful Project

## Introduction

As my Takaful NGO Management System became larger, I realized that accepting data from clients is not enough. Every request reaching my server can contain missing fields, incorrect values, unexpected data types, or even malicious input. My backend should never trust incoming data.

This is where validation becomes important.

Validation is one of the first layers that protects my application. It helps me ensure that incoming data matches the rules defined by my system before it reaches my services, repositories, or database.

---

# What Is Validation?

Validation is the process of checking whether incoming data matches the format and rules expected by my application.

For example, when creating a family, I expect something like:

```json
{
  "primaryPhone": "0599123456",
  "password": "StrongPassword123"
}
```

I do not want someone sending:

```json
{
  "primaryPhone": true,
  "password": false
}
```

or:

```json
{
  "password": ""
}
```

or:

```json
{}
```

Validation allows my application to reject invalid requests immediately instead of discovering problems later inside business logic or database queries.

---

# Why Validation Is Important

Without validation:

- Invalid data could reach my services.
- My repositories could fail unexpectedly.
- Database operations could throw errors.
- Records could become inconsistent.
- The application could become more vulnerable to attacks.
- Debugging would become much harder.

Validation works as a security and quality checkpoint before any business logic starts executing.

---

# What Is Zod?

In my project, I use **Zod**.

Zod is a TypeScript-first validation library that allows me to define schemas describing exactly how data should look.

Installation:

```bash
npm install zod
```

Example:

```ts
import { z } from "zod";

const userSchema = z.object({
  name: z.string(),
  age: z.number(),
});
```

This schema says:

- name must be a string
- age must be a number

Zod allows me to validate incoming data before using it.

---

# Parse vs SafeParse

## parse()

```ts
const data = userSchema.parse(req.body);
```

If validation fails:

```ts
throw new ZodError(...)
```

An exception is thrown immediately.

---

## safeParse()

```ts
const result = userSchema.safeParse(req.body);
```

Instead of throwing an error, Zod returns:

```ts
{
  success: true,
  data: ...
}
```

or

```ts
{
  success: false,
  error: ...
}
```

This gives me full control over the response.

That is why my validation middleware uses `safeParse()`.

---

# My Validation Middleware

```ts
export const validate = (
  schema: ZodType,
  source: "body" | "params" | "query" = "body"
) =>
(req: Request, res: Response, next: NextFunction) => {
```

The middleware accepts:

- A Zod schema
- The source to validate

Examples:

```ts
validate(createFamilySchema)
```

Validates:

```ts
req.body
```

---

```ts
validate(idSchema, "params")
```

Validates:

```ts
req.params
```

---

```ts
validate(searchSchema, "query")
```

Validates:

```ts
req.query
```

---

# Understanding the Validation Flow

Inside the middleware:

```ts
const result = schema.safeParse(
  source === "params"
    ? req.params
    : source === "query"
    ? req.query
    : req.body
);
```

The middleware selects the correct request source and validates it.

---

If validation fails:

```ts
if (!result.success)
```

a response is returned:

```ts
return res.status(400).json({
  success: false,
  message: "validation failed",
  errors: ...
});
```

The request stops there.

The controller never executes.

---

If validation succeeds:

```ts
req.body = result.data;
```

The validated and transformed data replaces the original data.

Finally:

```ts
next();
```

Express moves to the next middleware or controller.

---

# Why I Prefer Validation Middleware Over Controller Parsing

Instead of:

```ts
export const create = async (req, res) => {
  const data = createFamilySchema.parse(req.body);

  ...
};
```

I can do:

```ts
router.post(
  "/",
  validate(createFamilySchema),
  controller.create
);
```

Then my controller becomes:

```ts
export const create = async (req, res) => {
  const family = await familyService.create(req.body);

  res.status(201).json(family);
};
```

The controller focuses on:

- Request handling
- Response handling

The validation middleware focuses on:

- Validation

This follows the Separation of Concerns principle.

---

# Separation of Concerns in My Project

I organize responsibilities as follows.

## Schemas

File:

```ts
family.schema.ts
```

Responsibility:

```text
Validation rules
```

---

## Types

File:

```ts
family.types.ts
```

Responsibility:

```text
DTO types
```

Example:

```ts
export type CreateFamilyDto =
  z.infer<typeof createFamilySchema>;

export type UpdateFamilyDto =
  z.infer<typeof updateFamilySchema>;
```

---

## Controller

Responsibility:

```text
HTTP requests and responses
```

---

## Service

Responsibility:

```text
Business logic
```

---

## Repository

Responsibility:

```text
Database operations
```

---

# DTOs Using Zod

Because my schemas already describe valid data, I can generate TypeScript types automatically.

Example:

```ts
export type CreateFamilyDto =
  z.infer<typeof createFamilySchema>;
```

This means I do not need to write the DTO manually.

The TypeScript type always stays synchronized with the validation schema.

This eliminates duplication.

---

# Understanding the Zod Methods I Use

## z.string()

Validates text values.

Example:

```ts
city: z.string({
  message: "City is required"
})
```

The `message` option provides a custom error message when validation fails.

Example:

```json
{
  "city": 123
}
```

Response:

```json
{
  "message": "City is required"
}
```

---

## z.number()

Validates numeric values.

Example:

```ts
monthlyFamilyIncome: z.number({
  message: "Monthly family income is required"
})
```

If the value is missing or not a number:

```json
{
  "message": "Monthly family income is required"
}
```

---

## z.boolean()

Accepts only:

```ts
true
false
```

Example:

```ts
isDisplaced: z.boolean({
  message: "Displacement status is required"
})
```

---

## .min()

Specifies the minimum value or minimum length.

Example:

```ts
z.number()
  .min(0, {
    message: "Monthly family income cannot be negative"
  })
```

If:

```json
{
  "monthlyFamilyIncome": -100
}
```

Validation fails.

---

String example:

```ts
z.string()
  .min(3, {
    message: "City must be at least 3 characters"
  })
```

---

## .max()

Limits maximum length or value.

Example:

```ts
notes: z.string()
  .max(1000, {
    message: "Notes cannot exceed 1000 characters"
  })
```

This prevents extremely large payloads.

---

## .trim()

Example:

```ts
z.string().trim()
```

Removes unnecessary spaces.

Input:

```text
"    Gaza    "
```

Output:

```text
"Gaza"
```

---

## .optional()

Allows the field to be omitted.

Example:

```ts
street: z.string()
  .max(200)
  .optional()
```

Valid:

```json
{}
```

Valid:

```json
{
  "street": "Main Street"
}
```

---

## .nullable()

Allows null values.

Example:

```ts
rentCost: z.number()
  .min(0)
  .nullable()
```

Valid:

```json
{
  "rentCost": null
}
```

---

## .positive()

Allows only numbers larger than zero.

Example:

```ts
z.number().positive({
  message: "Value must be positive"
})
```

Valid:

```json
{
  "value": 100
}
```

Invalid:

```json
{
  "value": -100
}
```

---

## .regex()

Allows pattern matching.

Example:

```ts
z.string().regex(
  /^05\d{8}$/,
  {
    message: "Invalid phone number format"
  }
)
```

Useful for:

- Phone numbers
- Passwords
- IDs
- Custom formats

---

## z.enum()

Only accepts predefined values.

Example:

```ts
housingType: z.enum(HousingType, {
  message: "Invalid housing type"
})
```

Valid:

```json
{
  "housingType": "RENT"
}
```

Invalid:

```json
{
  "housingType": "SOMETHING_RANDOM"
}
```

---

## z.object()

Creates a structured object schema.

Example:

```ts
const addressSchema = z.object({
  city: z.string(),
  street: z.string(),
});
```

This means both fields must satisfy their validation rules.

---

## .partial()

Makes every property optional.

Example:

```ts
const updateAssessmentSchema =
  assessmentSchema.partial();
```

Originally:

```ts
{
  income: number;
  rentCost: number;
}
```

After:

```ts
{
  income?: number;
  rentCost?: number;
}
```

Perfect for PATCH requests.

---

# Understanding My Prisma Enums

Example:

```ts
import { FamilyStatus }
from "../../../generated/prisma/enums.js";
```

This enum comes from:

```prisma
enum FamilyStatus {
  PENDING
  APPROVED
  REJECTED
}
```

inside:

```prisma
schema.prisma
```

Prisma generates the TypeScript enum automatically.

Usage:

```ts
FamilyStatus.APPROVED
```

instead of:

```ts
"APPROVED"
```

---

# Single Source of Truth

The database schema becomes the source of truth.

I only define the enum once:

```prisma
enum FamilyStatus
```

Then Prisma generates:

- Database values
- TypeScript types
- Enum definitions

Everything stays synchronized automatically.

---

# Prisma Update Types

Inside my repositories I use:

```ts
type FamilyUpdateData =
  Prisma.FamilyUncheckedUpdateInput;
```

```ts
type AssessmentUpdateData =
  Prisma.FamilyAssessmentUncheckedUpdateInput;
```

```ts
type AddressUpdateData =
  Prisma.AddressUncheckedUpdateInput;
```

These are automatically generated by Prisma.

They come from:

```ts
import { Prisma } from "@prisma/client";
```

or my generated Prisma client.

---

# Why I Use These Types

Consider:

```ts
export const updateFamily = (
  id: bigint,
  data: FamilyUpdateData
)
```

Prisma already knows:

- Which fields belong to Family
- Which field types are valid
- Which updates are allowed

Instead of manually creating update types, I reuse Prisma's generated types.

This gives me:

- Better type safety
- Less duplication
- Easier maintenance

---

# How Validation Improves Security

Validation is not only about correctness.

It is also an important security layer.

Every request coming from the internet should be considered untrusted.

Validation helps reduce the attack surface of my application.

---

# What Is Cross-Site Scripting (XSS)?

Cross-Site Scripting (XSS) is an attack where an attacker stores or injects JavaScript code that later executes inside another user's browser.

Example input:

```html
<script>
alert("Hacked");
</script>
```

If this value is stored and later rendered directly on a webpage, the browser executes it as JavaScript.

Potential consequences include:

- Session theft
- Token theft
- User impersonation
- Fake forms
- Browser manipulation

---

# How Validation Helps Reduce XSS Risk

Example:

```ts
z.string()
  .trim()
  .max(100, {
    message: "Name cannot exceed 100 characters"
  })
```

This helps by limiting:

- Invalid types
- Extremely long payloads
- Unexpected structures

Validation reduces attack possibilities because my application only accepts data matching expected formats.

However, validation alone does not completely prevent XSS.

Additional protections include:

- Escaping HTML output
- Avoiding raw HTML rendering
- Using React's default escaping behavior
- Sanitizing dangerous content when necessary

Validation is one layer of defense, not the only layer.

---

# How Validation Protects My Server

Validation prevents many common problems.

Wrong type:

```json
{
  "income": "abc"
}
```

---

Missing field:

```json
{}
```

---

Invalid enum:

```json
{
  "status": "SUPER_ADMIN"
}
```

---

Negative values:

```json
{
  "monthlyIncome": -500
}
```

---

Extremely large input:

```json
{
  "notes": "100000 characters..."
}
```

---

Unexpected object structure:

```json
{
  "currentAddress": true
}
```

All of these requests are rejected before reaching my business logic.

---

# What I Learned

Validation is one of the most important layers in my backend architecture. It ensures that incoming data follows the rules defined by my application before it reaches services, repositories, or the database.

Using Zod allows me to describe these rules in a clear and maintainable way. My validation middleware centralizes validation logic and keeps controllers focused on handling requests and responses. By generating DTO types from Zod schemas and importing enums and update types from Prisma, I avoid duplication and maintain a single source of truth across my application.

Most importantly, validation improves reliability, developer experience, maintainability, and security. It prevents invalid data, reduces common attack surfaces, and ensures that every layer of my Takaful system receives clean and predictable input.