# 02 - Express Request and Response

# Introduction

In the previous document, I learned how HTTP and REST work and how clients communicate with servers.

Now the next question becomes:

```text
How does my Node.js application actually receive and process HTTP requests?
```

This is where Express comes in.

Express is the framework I use in my Takaful NGO Management System to build APIs, define routes, process requests, execute middleware, and send responses.

This document focuses entirely on Express-specific concepts.

For REST concepts such as:

- HTTP Methods
- Resources
- Path Parameters
- Query Parameters
- Status Codes

refer to: [01-http-and-rest.md](./HTTP-RESTful-APIs.md)

---

# The Node.js HTTP Module

Before Express existed, Node.js already provided a built-in HTTP module.

Example:

```ts
import http from "http";

const server = http.createServer((req, res) => {
  res.end("Hello World");
});

server.listen(3000);
```

This works.

However, building a complete backend using only the HTTP module quickly becomes complicated.

For every request I would need to manually handle:

```ts
req.url

req.method

req.headers
```

as well as:

```ts
JSON parsing

routing

validation

middleware

response formatting
```

This leads to a lot of repetitive code.

---

# What is Express?

Express is a web framework built on top of Node's HTTP module.

Instead of writing:

```ts
http.createServer(...)
```

for everything,

I can write:

```ts
app.get(...)

app.post(...)

app.patch(...)

app.delete(...)
```

and Express handles the low-level HTTP details.

Think of Express as:

```text
Node.js HTTP Module with routing, request parsing and response utilities
```

So instead of manually checking:

```ts
if (req.url === "/api/items")
```

I can write:

```ts
router.get("/items", handler);
```

which is significantly cleaner.

---

# Creating an Express Server

A minimal Express application:

```ts
import express from "express";

const app = express();

app.get("/", (req, res) => {
  res.send("Server Running");
});

app.listen(3000);
```

Request:
``
GET /
``

Response:
``
Server Running
``

Express automatically creates the HTTP server and manages request handling.

---

# Request Lifecycle in Express

Every request follows a predictable path.

Example:

```text
Client
    ↓
Express Application
    ↓
Middleware
    ↓
Route Matching
    ↓
Route Handler
    ↓
Response
    ↓
Client
```

A slightly more realistic version:

```text
Client
    ↓
authenticate
    ↓
authorize
    ↓
Controller
    ↓
Response
```

using concepts from my Takaful backend.

---

# The Request Object (req)

The request object contains everything sent by the client.

Example:

```ts
app.get("/example", (req, res) => {
  console.log(req);
});
```

Express creates this object automatically.

---

## Request Structure

```text
req
├── params
├── query
├── body
├── headers
├── cookies
├── user
├── method
├── url
└── ip
```

---

## Conceptual View

```text
req
│
├── req.params
│   └── URL identifiers
│
├── req.query
│   └── Filtering and pagination
│
├── req.body
│   └── Request payload
│
├── req.headers
│   └── Metadata
│
└── req.user
    └── User added by authentication middleware
```

---

# req.params

Path parameters were introduced in: [01-http-and-restful apis.md](./HTTP-RESTful-APIs.md)

Express exposes them through:
``
req.params
``

Example route:

```ts
router.get("/:id", itemController.findOne);
```

Request:
``
GET /api/items/15
``

Inside Express:
``
req.params
`` contains:

```ts
{ id: "15" }
```

Accessing the value of 
``
req.params.id
``

Actual example from my Item module:

```ts
export const findOne = async (req, res) => {
  const item = await itemService.getById(req.params.id);

  return res.status(200).json({
    success: true,
    data: item,
  });
};
```

---

# req.query

Query parameters were introduced in: [01-http-and-restul-apis.md](./HTTP-RESTful-APIs.md)

Express query parameters through:
``
req.query
``

Example:

```ts
GET /api/items?page=2&limit=20
```

Express provides:
``
req.query
`` as:

```ts
{
  page: "2",
  limit: "20"
}
```

Example from my project:

```ts
const query = listItemsQuerySchema.parse(req.query);
```

The parsed values are then used for:

```text
Pagination

Filtering

Searching
```

---

# req.body

The request body contains the data submitted by the client. For example:

```ts
POST /api/items
```

Body:

```json
{
  "name": "Rice",
  "unit": "KG"
}
```

Express exposes this through:
``
req.body
``

Result:

```ts
{
  name: "Rice",
  unit: "KG"
}
```

Example from my Item module:

```ts
const data = createItemSchema.parse(req.body);
```

The controller receives the body and validates it before continuing.

---

# req.headers

Headers contain request metadata.

Example request:

```http
Authorization: Bearer ey...
Content-Type: application/json
Accept: application/json
```

Express exposes them through:
``
req.headers
``

Example:

```ts
console.log(req.headers.authorization);
```

Possible result:

```ts
"Bearer eyJhbGci..."
```

Headers often contain infromation needs to be sent with each request:

```text
Authentication Tokens

Content Types

Languages

Browser Information
```

---

# The Response Object (res)

The response object is used to send data back to the client.

Express automatically creates it.

Structure:

```text
res
│
├── status()
├── json()
├── send()
├── end()
├── set()
└── cookie()
```

---

# res.status()

Sets the HTTP status code.

```ts
res.status(200);
```

means:
``
Success
``

---

```ts
res.status(404);
```

means:
``
Resource Not Found
``

---

# res.json()

Sends a JSON response.

```ts
return res.json({
  success: true,
});
```

Response:
``
{ "success": true }
``

---

# res.send()

Sends content directly.

```ts
res.send("Server Running");
```

Response:
``
Server Running
``

---

# res.end()

Terminates the response without sending additional content.

```ts
res.end();
```

---

# res.set()

Adds response headers.

```ts
res.set("Cache-Control", "no-store");
```

---

# res.cookie()

Creates cookies.

```ts
res.cookie("theme", "dark");
```

---

# Most Common Response Pattern

Most APIs use:

```ts
return res.status(201).json({
  success: true,
  data: item,
});
```

Where `data` is the **Response Body**

---

# express.json()

One of the most important Express middleware functions.

```typescript
app.use(express.json());
```

Many beginners use it without understanding why it exists.

Its job is:

```text
Parse JSON
Convert JSON into a JavaScript object
Store the result in req.body
```

---

## Without express.json()

Request:

```json
{ "name": "Rice }
```

Result:

```ts
req.body === undefined
```

Express cannot parse the JSON payload.

---

## With express.json()

Request:

```json
{ "name": "Rice" }
```

Result:

```ts
req.body = { name: "Rice" }
```

Now the application can use the data.

---

# Middleware

Middleware sits between the request and the route handler.

Flow:

```text
Request
    ↓
Middleware 1
    ↓
Middleware 2
    ↓
Route Handler
    ↓
Response
```

Middleware can:

- Validate

- Authenticate

- Authorize

- Transform

- Log

- Filter

requests.

---

# Middleware Example from My Project

### Authentication middleware 
As I created it in the common middlwares as almost every router would need to use it for example:

```ts
router.use(authenticate);
```

Every request must pass through:
``
authenticate
`` before reaching the controller.

---

### Authorization middleware:


This middleware checks whether the user is allowed to perform the action. I created this middleware inside my common/middlewares directory too.

Example:

```ts
router.post(
  "/",
  authorize(
    UserRole.ADMIN,
    UserRole.BRANCH_MANAGER,
    UserRole.INVENTORY_MANAGER
  ),
  itemController.create
);
```

---

# Basic Security Concepts

Before a request reaches my controller, it may pass through a series of security-related middleware.

Common examples:

```text
Authentication

Authorization

Validation

Rate Limiting
```

Authentication verifies identity.

Authorization verifies permissions.

Validation ensures data is safe and correctly formatted.

Rate limiting protects APIs from abuse.

---

## Public Routes

Accessible without authentication.

Examples:

```http
POST /auth/login

POST /auth/register
```

---

## Protected Routes

Require authentication before access is granted.

Example:

```ts
router.use(authenticate);
```

After this point all routes become protected.

---

## Additional Topics

The implementation details are covered separately in:

```text
authentication.md

authorization.md
```

to avoid mixing security concerns with Express fundamentals.

---

# Summary

Express is a web framework built on top of Node's HTTP module that simplifies API development.

It provides routing, middleware, request parsing, and response utilities that would otherwise require significant manual work.

The request object (`req`) contains everything sent by the client, including route parameters, query parameters, request bodies, headers, and user information.

The response object (`res`) allows me to send status codes, JSON payloads, headers, cookies, and other response data back to the client.

Middleware acts as a processing pipeline between incoming requests and route handlers and is heavily used for authentication, authorization, validation, and logging.

Understanding `req`, `res`, middleware, and `express.json()` forms the foundation for building maintainable Express applications and prepares me for the next stage of my backend learning journey: application architecture, controllers, services, repositories, Prisma, and database interaction.