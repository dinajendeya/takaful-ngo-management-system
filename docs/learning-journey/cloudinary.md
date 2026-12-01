# 09 - File Uploads & Cloudinary Integration

## Goal

In this chapter of my learning journey, I learned how to handle image uploads in my Express.js backend securely. Instead of storing images on my server, I used Cloudinary as a cloud storage provider and saved only image URLs in my database.

This approach is used by many production systems because it is scalable, secure, and prevents my server from becoming responsible for storing large files.

---

# Why I Needed Cloudinary

Initially, I thought I could store uploaded files directly inside my project:

```text
uploads/
├── avatar1.jpg
├── avatar2.png
└── avatar3.jpg
```

However, this creates several problems:

- Server storage eventually fills up.
- Images may disappear during deployment.
- Multiple backend instances cannot easily share files.
- Backups become more difficult.
- Image optimization becomes my responsibility.

Instead, I decided to use Cloudinary.

The new flow became:

```text
Client
   |
   | Upload Image
   ↓
Express API
   |
   ↓
Cloudinary
   |
   ↓
Image URL
   |
   ↓
PostgreSQL
```

My database stores only the URL:

```text
https://res.cloudinary.com/.../avatar.jpg
```

---

# Creating a Cloudinary Account

I created a free account at:

https://cloudinary.com

After signing in, Cloudinary provided three important values:

```env
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

These credentials allow my backend to upload files to my Cloudinary account.

---

# Environment Variables

I added the credentials to my `.env` file:

```env
CLOUDINARY_CLOUD_NAME=my-cloud
CLOUDINARY_API_KEY=xxxxxxxxxx
CLOUDINARY_API_SECRET=xxxxxxxxxx
```

I also ensured `.env` is ignored by Git:

Sensitive credentials should never be committed.

---

# Packages I Installed and Why I need them

I installed Cloudinary, Multer and Multer-Storage-Cloudinary:

```bash
npm install cloudinary multer multer-storage-cloudinary
```
Official Cloudinary SDK allows my backend to communicate with Cloudinary. Without the SDK, I would need to manually make HTTP requests.

Also Express cannot properly handle uploaded files by itself. `Multer` reads multipart form-data requests and creates:
``
req.file
``
or
``
req.files
`` for me.

I installed Multer TypeScript definitions too, as it doesn't bundle its type definsion in the official package.

```bash
npm install -D @types/multer
```

At the same time, multer-storage-cloudinary acts as a bridge between Multer and Cloudinary.

Instead of:

```text
Upload
 ↓
Temp Folder
 ↓
Cloudinary
 ↓
Delete Temp File
```

I can directly do:

```text
Upload
 ↓
Cloudinary
```

---

# Project Structure

I created the following files:

```text
src
├── config
│   ├── cloudinary.ts
│   └── cloudinaryStorage.ts
│
├── common
│   └── middlewares
│       └── upload.middleware.ts
```

---

# cloudinary.ts

Location:

```text
src/config/cloudinary.ts
```

Code:

```ts
import { v2 as cloudinary } from "cloudinary";

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key: process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

export default cloudinary;
```

## Responsibility

This file is responsible only for: **Connecting my application to Cloudinary.** I configure Cloudinary once and reuse it everywhere.

---

# cloudinaryStorage.ts

Location:

```text
src/config/cloudinaryStorage.ts
```

Code:

```ts
import { CloudinaryStorage } from "multer-storage-cloudinary";
import cloudinary from "./cloudinary.js";

export const storage = new CloudinaryStorage({
  cloudinary,

  params: async () => ({
    folder: "takaful/users",
  }),
});
```

## Responsibility

This file defines: **Where uploaded files should be stored.** So Cloudinary automatically checks if the folder name exists to store the uploded files or images inside it or creates it if no exist. For example:

```ts
folder: "takaful/users"
```

creates:

```text
takaful
└── users
```

inside the Cloudinary dashboard.

I do not need to manually create this folder beforehand.

---

# upload.middleware.ts

Location:

```text
src/common/middlewares/upload.middleware.ts
```

Code:

```ts
import multer from "multer";
import { storage } from "../../config/cloudinaryStorage.js";

export const upload = multer({
  storage,

  fileFilter: (_req, file, cb) => {
    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
      return;
    }

    cb(new Error("Only JPEG, PNG and WEBP images are allowed"));
  },

  limits: {
    fileSize: 5 * 1024 * 1024,
  },
});
```

---

Here I had a security concern: what if somenoe wishes to upload a milicious file while I expect an image? 

Becuase of that I decided to add the `fileFilter` which checks if the file type matches the types I accepted in my application before being uploaded.

Look at the parameters:

```ts
(_req, file, cb)
```

`_req` : Normal Express request object.

I am not using it here.
The underscore tells other developers that this parameter is intentionally unused.

---

`file` : Information about the uploaded file.

Example:

```ts
{
  originalname: "avatar.png",
  mimetype: "image/png"
}
```

---

`cb` : Callback function tells Multer whether to: **Accept** or **Reject** the file.

Accept:

```ts
cb(null, true);
```

Reject:

```ts
cb(new Error("Invalid file type"));
```

---

# MIME Types

Instead of checking file names, I check MIME types:

```ts
image/jpeg
image/png
image/webp
```

This is more secure because:
``
virus.exe
`` can be renamed to:
``
virus.jpg
`` but its MIME type reveals its true content.

---

# Limiting File Size

I also limited uploads:

```ts
limits: {
  fileSize: 5 * 1024 * 1024,
}
```

This equals:
``
5 MB
`` and prevents overly large uploads.

---

# Extending My User Schema

Now I need a way to store the Url, so to the `User` model.
 I added:

```prisma
avatarUrl String?
```

I used:
``
String?
`` because not every user will upload a profile picture. It is not required.

---

# Running a Migration

After changing my schema:

```bash
npx prisma migrate dev --name add-user-avatar
```

Prisma generated and applied the database migration.

---

# Why I Did Not Add avatarUrl To My DTOs

I intentionally did not add:
``
avatarUrl
`` to:
``createUserSchema`` and ``updateUserSchema`` because users should not directly provide image URLs.

Bad:

```json
{
  "avatarUrl": "https://random-website.com/image.png"
}
```

Good:

```text
Upload Image
      ↓
Cloudinary
      ↓
Backend receives URL
      ↓
Database updated
```

The backend should always control uploaded file URLs.

---

# Repository Change

I added a dedicated repository method:

```ts
export const updateAvatar = (
  id: bigint,
  avatarUrl: string,
  tx: Prisma.TransactionClient,
) =>
  tx.user.update({
    where: { id },
    data: { avatarUrl },
  });
```

Responsibility: **Persist avatar URL to the database.**

---

# Service Change

I created a dedicated service method:
``
updateAvatar()
``

Responsibilities:

- Verify user exists.
- Update avatar URL.
- Record audit logs.
- Execute inside a transaction.

Business logic belongs in the service layer.

---

# Controller Change

I created:
``
updateAvatar()
``

Responsibilities:

- Read uploaded file.
- Extract Cloudinary URL.
- Call service layer.
- Return response.

Example:

```ts
req.file.path
```

contains the Cloudinary image URL.

---

# Dedicated Avatar Endpoint

Instead of allowing users to modify:
``
avatarUrl
`` through the general update endpoint, I created a dedicated endpoint.

```http
PATCH /users/me/avatar
```

This follows the principle:

```text
One operation
=
One endpoint
```

---

# Route

```ts
router.patch(
  "/me/avatar",
  authenticate,
  upload.single("avatar"),
  userController.updateAvatar,
);
```

---

This line:
```ts
upload.single("avatar")
```

From the frontend, it
expects:

```ts
formData.append("avatar", file);
```
The names must match.

---

# Request Flow

The complete flow now looks like:

```text
Frontend
    |
    | FormData
    |
    ▼
upload.single("avatar")
    |
    ▼
fileFilter
    |
    ▼
Cloudinary
    |
    ▼
req.file.path
    |
    ▼
Controller
    |
    ▼
Service
    |
    ▼
Repository
    |
    ▼
PostgreSQL
```

---

# What I Learned

Through this implementation I learned:

- Why production systems store image URLs instead of image files.
- How Cloudinary integrates with Express.
- How Multer populates `req.file`.
- How file filtering works.
- Why MIME type validation is important.
- Why file size limits matter.
- How to design dedicated upload endpoints.
- How to keep responsibilities separated between controller, service, repository, and middleware layers.
- How to securely support profile image uploads in my Takaful Management System.

This implementation follows the same clean architecture principles I use throughout my system:

```text
Route
 ↓
Middleware
 ↓
Controller
 ↓
Service
 ↓
Repository
 ↓
Database
```

while allowing users to upload profile pictures securely through Cloudinary.