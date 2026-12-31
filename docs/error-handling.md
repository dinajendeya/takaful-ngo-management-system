# Error Handling & Conventions

## Error Handling Overview

I organize error handling across route middleware, service-level checks, and a global error handler. Authentication, authorization, and request validation run in the route layer where configured. Services enforce resource-specific access and business rules. Service errors use the shared `AppError` class where applicable; unexpected errors are handled by the global middleware.

The global handler is registered after the API routers and the not-found middleware in `app.ts`. Some expected middleware failures return their response directly, while errors passed or thrown to Express continue through the global error-handling chain.

## Middleware-Level Error Handling

I apply middleware in the relevant route files, before the controller. Protected routes typically authenticate the request, authorize the principal or role, validate the required request data, and then invoke the controller. Public routes may use validation without authentication.

### Authentication Middleware

The `authenticate` middleware reads a bearer access token, verifies it, and places its `AuthUser` claims on `req.user`. It also applies the user password-change check. Missing or invalid tokens receive a direct `401` response. A user who must change their password receives `403`; the password-change and logout routes are exempt from this check.

### General Authorization Middleware

The `authorize(...roles)` middleware checks that the authenticated principal is an internal `USER` and that the user's role is among those allowed for the route. It returns `403` when those conditions are not met. It is separate from authentication and does not validate the token itself.

### Principal-Type Authorization Middleware

The middleware implemented in the source is named `authorizePrincipal`, not `requirePrincipal`. It checks whether the authenticated request's `principalType` matches one of the permitted principal types, such as `FAMILY` or `DONOR`. It returns `403` for a mismatch and is used after authentication on principal-specific routes, including family and donor portals.

### Validation Middleware

The `validate` middleware receives a Zod schema and validates the request body, route parameters, or query string, as selected by the route definition. A failed parse returns `400` with a validation message and an `errors` array containing field paths and Zod messages; the controller is not called. On success, the parsed body or query data is assigned back to the request before the controller runs.

## Service-Level Error Handling

Route middleware provides general access control, while services make decisions that depend on the requested resource or domain rules. For example, family services restrict branch managers to families in their branch and prevent family principals from editing family records. Volunteer services require an approved volunteer and an active project for assignment, and check that a project manager manages the project being assigned.

Services also enforce business rules such as duplicate detection, valid state transitions, and resource existence. For example, the volunteer service rejects duplicate applications with `409`, prevents review of applications that are no longer pending, and requires a volunteer to be assigned to a project before paying a stipend. These failures use `AppError` where applicable and are handled by the global error middleware.

## Centralized Error Management

The shared `AppError` extends JavaScript's `Error` and carries a `message` and `statusCode`. Services use it to represent application errors with an appropriate HTTP status. In the Express 5 application, rejected asynchronous route handlers enter the error-handling chain. The global handler recognizes `ZodError` and `AppError`; other errors are treated as unexpected.

The global error handler is installed at the end of `app.ts`, after a not-found middleware that forwards unknown routes as a `404` `AppError`. It returns application error messages with their specified status codes. For unexpected errors, it logs the error to the server console and returns a generic `500` response without exposing internal error details.

Authentication, authorization, and request-validation middleware also return their expected failures directly rather than forwarding them to the global handler. A `ZodError` that does reach the global handler is returned as `400` with the message `"Validation failed"` and the same field/message error-item shape.

## Standard Error Response

Application errors and unexpected errors use this response shape:

```json
{
  "success": false,
  "message": "A volunteer with this email already exists"
}
```

Validation errors include field-level details:

```json
{
  "success": false,
  "message": "validation failed",
  "errors": [
    {
      "field": "fullName",
      "message": "Full name is required"
    }
  ]
}
```

The message capitalization differs between the route validation middleware and the global `ZodError` handler, as implemented.

## HTTP Status Codes

| Status | Meaning in Takaful |
|---|---|
| `400` | Invalid request data or a business rule/state constraint prevents the operation. |
| `401` | Authentication is missing or invalid, or credentials/refresh token are invalid. |
| `403` | The authenticated principal or role is not permitted to perform the operation. |
| `404` | A requested route or resource cannot be found. |
| `409` | The request conflicts with existing data, such as a duplicate volunteer email. |
| `500` | An unexpected error occurs, or an operation cannot complete because of an internal failure. |

I do not include `422` because the current implementation reports request-validation failures as `400`.

## Error Handling Conventions

- I use `AppError` for application-specific failures that need a deliberate message and HTTP status.
- I place authentication, role or principal authorization, and Zod request validation in route definitions where required.
- I keep resource-scoped authorization and domain rules in services when they depend on application data.
- I return consistent JSON error responses with `success: false`; validation responses additionally include field-level errors.
- I route unhandled errors through the global handler and return a generic message for unexpected failures rather than exposing internal details.
- I use only status codes supported by the current implementation; validation and business-rule failures commonly use `400`, while access, missing-resource, and conflict conditions use their corresponding `401`, `403`, `404`, and `409` statuses.
