# 01 - HTTP and REST

This document summarizes the web fundamentals I learned while building my backend applications. Before discussing Express, middleware, controllers, or repositories, it is important to understand how the web itself works and how RESTful APIs are designed.

---

# What is an API?

API stands for:

```text
Application Programming Interface
```

An API is a contract that allows two software applications to communicate with each other.

In my Takaful NGO Management System, the frontend does not communicate directly with PostgreSQL. Instead, it communicates with my backend API.

Example:

```text
Frontend
    ↓
REST API
    ↓
Backend
    ↓
PostgreSQL
```

When a user clicks:

```text
Create Category
```

the frontend sends a request to my API.

My backend processes the request, performs validation and business logic, makes a database query if necessary, and returns a response.

---

# What is REST?

REST stands for:
``
Representational State Transfer
``

REST is not a technology, framework, or library.

It is just a set of architectural principles used when designing APIs.

The idea behind REST is to expose resources through URLs and manipulate those resources using standard HTTP methods.

Instead of creating custom actions such as:

```http
POST /create-category
POST /delete-category
```

REST encourages me to expose a resource:

```http
/api/categories
```

and use different HTTP methods to perform different actions.

---

# What is RESTful?

RESTful means:

```text
Following REST principles
```

A RESTful API uses:

- Resources
- Standard HTTP methods
- Predictable URLs
- Standard HTTP status codes

Example:

```http
GET /api/categories
POST /api/categories
GET /api/categories/5
PATCH /api/categories/5
DELETE /api/categories/5
```

This is RESTful because the resource remains the same:

```text
categories
```

while the HTTP method defines the operation.

A less RESTful approach would be:

```http
POST /create-category
POST /update-category
POST /delete-category
```

because the action is embedded inside the URL.

---

# What is HTTP?

HTTP stands for:

```text
HyperText Transfer Protocol
```

HTTP is the communication protocol used between clients and servers.

Whenever a browser, mobile application, Postman, or another service communicates with my backend, it uses HTTP.

Example:

```text
Browser
    ↓
HTTP Request
    ↓
Server
    ↓
HTTP Response
    ↓
Browser
```

Every RESTful API is built on top of HTTP.

---

# What is HTTPS?

HTTPS means:
``
HTTP Secure
``

HTTPS is simply HTTP combined with encryption using TLS/SSL.

**Without HTTPS:** Data can potentially be intercepted.

**With HTTPS:**
Data is encrypted.


Example:

```http
http://api.takaful.org
```

Not secure.

---

```http
https://api.takaful.org
```

Secure.

In production, APIs should always use HTTPS.

---

# HTTP Request vs HTTP Response

Communication over HTTP always follows the same pattern.

The client sends a request.

The server returns a response.

Example request:

```http
POST /api/categories
Content-Type: application/json

{
  "name": "Food Supplies"
}
```

Example response:

```http
201 Created
```

```json
{
  "success": true,
  "data": {
    "id": 1,
    "name": "Food Supplies"
  }
}
```

The client always starts the conversation.

The server responds.

---

# What is CRUD?

CRUD stands for:

| Letter | Meaning |
|----------|----------|
| C | Create |
| R | Read |
| U | Update |
| D | Delete |

Almost every resource in a backend application supports CRUD operations.

Examples from my system:

```text
Categories
Items
Families
Users
Branches
Assessments
```

Each of these resources usually supports creating, reading, updating, and deleting data.

---

# HTTP Methods

HTTP methods define what operation I want to perform.

| Method | Purpose |
|----------|----------|
| GET | Retrieve data |
| POST | Create data |
| PATCH | Partially update data |
| PUT | Replace data |
| DELETE | Remove data |

Examples:

```http
GET /api/categories
```

Retrieve categories.

---

```http
POST /api/categories
```

Create category.

---

```http
PATCH /api/categories/5
```

Update category of id 5.

---

```http
DELETE /api/categories/5
```

Delete category of id 5.

---

# REST Resources

REST revolves around resources.

In my Takaful NGO Management System, examples include:

```text
Categories
Items
Families
Family Members
Users
Branches
Assessments
```

Each resource receives its own URL.

Examples:

```http
/api/categories
/api/items
/api/families
/api/users
/api/branches
```

The resource name usually appears as a plural noun.

---

# Category Module as a REST Resource

One of the simplest examples of REST in my project is the Category module.

Instead of thinking:

```text
Create Category
Delete Category
Update Category
```

REST encourages me to think:

```text
Categories Resource
```

Different operations are then expressed using different HTTP methods.

---

## CRUD Mapping

| Action | HTTP Method | Endpoint |
|------------|------------|------------|
| Create Category | POST | /api/categories |
| List Categories | GET | /api/categories |
| Get Category | GET | /api/categories/:id |
| Update Category | PATCH | /api/categories/:id |
| Delete Category | DELETE | /api/categories/:id |

---

## Express Route Example

A typical RESTful Category router looks like:

```ts
router.get("/", categoryController.findAll);

router.get("/:id", categoryController.findOne);

router.post("/", categoryController.create);

router.patch("/:id", categoryController.update);

router.delete("/:id", categoryController.remove);
```

Notice that the URL remains:

```text
/categories
```

while the HTTP method changes.

---

# URL Anatomy

A REST API URL contains multiple parts.

Example:

```http
https://api.takaful.org:3000/api/v1/categories/15?includeDeleted=true&page=2#response-example
```

---

## Visual Breakdown

![url anatomy](../assets/learning-journey/restful-api/url-anatomy.jpg)

---

## URL Components Reference

| Component | Example | Purpose |
|------------|----------|----------|
| Protocol | https | Defines communication protocol |
| Subdomain | api | Separates API traffic |
| Domain | takaful.org | Main application domain |
| Port | :3000 | Server listening port |
| API Root | /api | API namespace |
| Version | /v1 | API versioning |
| Resource | /categories | Resource collection |
| Resource ID aka path parameter | /15 | Specific resource |
| Query Parameter | ?includeDeleted=true | Filter data |
| Fragment | #response-example | Client-side navigation |

---

# Path Parameters

Path parameters identify a specific resource.

Example:

```http
GET /api/categories/15
```

Here:
``
15
`` is the primary identifier of the category.

Means: give me category number `15`.

---

# Query Parameters

Query parameters modify how data is returned.

Example:

```http
GET /api/categories?page=2&limit=20
```

Here:

```text
page = 2

limit = 20
```

do not identify categories.

Instead, they modify the query and its filters.

Think: give me `page 2` with `20 records`.

Examples:

```http
GET /api/categories?search=food

GET /api/items?includeDeleted=true

GET /api/families?page=3
```

---

# Path Parameters vs Query Parameters

One of the most important REST concepts.

>Path parameters identify a resource and they are required to target a specific one.

>Query parameters modify how data is returned and they are optionals.

---

# HTTP Status Codes

Status codes tell the client what happened.

## Most Common Status Codes

| Code | Meaning |
|-------|----------|
| 200 | Success |
| 201 | Resource Created |
| 204 | Success With No Content |
| 400 | Bad Request |
| 401 | Unauthenticated |
| 403 | Forbidden |
| 404 | Not Found |
| 409 | Conflict |
| 422 | Validation Error |
| 500 | Internal Server Error |

Examples from my backend:

Creating category:

```http
201 Created
```

---

Retrieving categories:

```http
200 OK
```

---

Deleting category:

```http
204 No Content
```

---

# Using Postman to Test My APIs

While building my Takaful NGO Management System, I often need to test endpoints before the frontend is finished to seamless the process of connecting frontend with backend.

This is where Postman becomes useful.

Postman allows me to manually send HTTP requests and inspect the responses returned by my backend.

Instead of creating a frontend first, I can directly test:

```http
GET /api/categories

POST /api/categories

PATCH /api/categories/5

DELETE /api/categories/5
```

from Postman.

---

## Why I Use Postman

Postman allows me to:

- Send HTTP requests
- Send JSON bodies
- Add request headers
- Store JWT tokens
- Test protected routes
- Save API collections
- Validate API responses

Postman helps me verify API behavior before the frontend consumes it.

---

# Using Burp Suite to Inspect and Manipulate HTTP Traffic

While Postman helps me manually create and send requests, Burp Suite helps me inspect, intercept, analyze, and modify requests that already exist.

Burp Suite sits between the client and the server and acts as a proxy.

Flow:
```
Browser
    ↓
Burp Suite
    ↓
Backend API
```

Instead of creating requests manually, I can capture real requests generated by a browser, frontend application, or mobile application.

This allows me to study how web applications communicate and understand the structure of real-world HTTP traffic.

One of the most powerful features of Burp Suite is interception.

When interception is enabled, Burp Suite pauses a request before it reaches the server.

I can then:

- Modify parameters
- Change IDs
- Remove headers
- Add headers
- Modify JSON bodies
- Change query parameters
- Replay requests multiple times

Example:

Original request:

```ts
POST /api/categories

{
  "name": "Food Supplies"
}
```

Modified request:

```ts
POST /api/categories

{
  "name": "Food Supplies Modified"
}
```
The modified request is then forwarded to the server.

This makes Burp Suite extremely valuable for understanding how APIs work and for security testing.

While learning web security through PortSwigger Web Security Academy, I used Burp Suite extensively to intercept traffic, analyze requests and responses, manipulate parameters, and solve practical labs involving access control, authentication, sessions, and business logic vulnerabilities.

Unlike Postman, which is primarily used to create requests, Burp Suite focuses on observing and manipulating existing client-server communication.

Because Burp Suite contains a large ecosystem of tools such as:

- Proxy
- Repeater
- Intruder
- Comparer
- Decoder
- Logger

it deserves its own dedicated learning journey document in the future.

---

# Summary

By the end of this learning journey, I understand that RESTful APIs are built around resources exposed through URLs.

Clients communicate with servers using HTTP requests and servers return HTTP responses.

REST uses standard HTTP methods such as GET, POST, PATCH, PUT, and DELETE to manipulate resources.

HTTP is the communication protocol used between clients and servers while HTTPS is simply HTTP combined with encryption using TLS/SSL.

Almost every resource in a backend application supports CRUD operations: Create, Read, Update, Delete.

A URL is more than just a string. It contains information such as the protocol, domain, resource, path parameters, query parameters, and versioning information.

In my Takaful NGO Management System, resources such as Categories, Items, Families, Users, and Branches follow RESTful principles and are exposed through predictable URLs.

While Postman helps me manually create, send requests and test end points, Burp Suite helps me inspect, intercept, analyze, and modify requests that already exist

Before learning Express-specific concepts such as `req`, `res`, middleware, and routing, it is important to first understand the HTTP and REST foundations covered in this document.