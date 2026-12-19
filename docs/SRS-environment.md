# Operating Environment & Dependencies

**Document:** `docs/SRS-environment.md`
**Version:** 1.0
**Status:** Draft for review
**Source of truth:** `package.json`

This document describes the runtime, dependencies, external services, scripts, and deployment environment for the Takaful NGO Management System. All version pins come from `package.json`.

---

## 1. Runtime and Platform

| Item | Value |
|---|---|
| Runtime | Node.js LTS |
| Module system | ESM (`"type": "module"`) |
| Language | TypeScript |
| Build output | `dist/` |
| Production entry | `dist/server.js` |
| Development entry | `src/server.ts` via `tsx watch` |
| Package manager | npm |
| Target OS | Linux container (Railway); development on macOS, Linux, or Windows |

---

## 2. Database

| Item | Value |
|---|---|
| Engine | PostgreSQL |
| Production hosting | Neon (serverless) |
| ORM | Prisma 7 |
| Driver adapter | `@prisma/adapter-pg` |
| Schema | `prisma/schema.prisma` |
| Migrations | `prisma migrate dev` |
| Client generation | `prisma generate` → `src/generated/prisma/` |
| Seeds | `prisma/seeds/index.seed.ts` and per-module seed files |
| Transactions | Prisma `$transaction` for cross-domain writes |

**Note:** the Prisma client is generated into `src/generated/prisma/`, not the default `node_modules/.prisma/client`. Run `npm run prisma:generate` on every fresh checkout before type-check, build, or test.

**PostgreSQL version:** not pinned in `package.json`. The exact version is determined by the Neon project configuration and recorded in the deployment runbook.

---

## 3. Cache

| Item | Value |
|---|---|
| Engine | Redis |
| Production hosting | Upstash |
| Client | `redis` |
| Intended uses | Dashboard and report caching, rate limiting |

The API specification does not enumerate which endpoints use Redis. Cache keys, TTLs, and rate-limit thresholds are recorded in the deployment runbook.

---

## 4. File Storage

| Item | Value |
|---|---|
| Provider | Cloudinary |
| SDK | `cloudinary` |
| Multer integration | `multer-storage-cloudinary` |
| Multipart handling | `multer` |
| Client config | `src/config/cloudinary.ts` |
| Upload config | `src/config/cloudinaryStorage.ts` |
| Upload middleware | `src/common/middlewares/upload.middleware.ts` |
| Known upload endpoint | `PATCH /api/users/me/avater` (avatar update) |

---

## 5. Security and Auth Dependencies

| Item | Value | Purpose |
|---|---|---|
| JWT | `jsonwebtoken` | Access tokens (15-minute lifetime) and refresh tokens |
| Password hashing | `bcrypt` | Password hashing and verification |
| Cookie parsing | `cookie-parser` | Reading cookies (refresh-token transport if used) |
| Security headers | `helmet` | HTTP security headers |
| CORS | `cors` | Cross-origin resource sharing |
| Request logging | `morgan` | HTTP request logging |
| Input validation | `zod` | Request schema validation |

**Cookie transport:** the presence of `cookie-parser` suggests cookies may carry refresh tokens. Cookie attributes (`HttpOnly`, `Secure`, `SameSite`) and cookie names are recorded in the deployment runbook.

---

## 6. HTTP Framework

| Item | Value |
|---|---|
| Framework | Express 5 |
| Types | `@types/express` |
| Middleware chain | `authenticate` → `authorize` → `require-password-changed` / `require-family-password-changed` → policy / service assertion |
| Request validation | Zod schemas per route through `validate.middleware.ts` |

**Note:** Express 5 is the pinned major. Verify compatibility before adopting middleware that has not declared Express 5 support.

---

## 7. Development Tooling

| Item | Value | Purpose |
|---|---|---|
| TypeScript | `typescript` | Compilation, type checking |
| `tsx` | `tsx` | Watch-mode dev and integration test runner |
| ESLint | `eslint`, `@typescript-eslint/parser`, `@typescript-eslint/eslint-plugin` | Static analysis of `src/**/*.ts` |
| Node types | `@types/node` | Node.js typings |
| Test framework | `vitest` | Unit and catalog integration tests |
| HTTP test client | `supertest` | Endpoint-level integration tests |
| Supertest types | `@types/supertest` | Supertest typings |
| Test type-check | `tsc --noEmit -p tsconfig.tests.json` | Type-checks test sources |

---

## 8. Scripts

| Script | Command | When used |
|---|---|---|
| `dev` | `tsx watch src/server.ts` | Local development — auto-reload |
| `build` | `tsc` | Produces `dist/` |
| `start` | `node dist/server.js` | Production container entry |
| `lint` | `eslint src --ext .ts` | CI lint and local pre-commit |
| `prisma:generate` | `prisma generate` | After schema changes and on every fresh checkout |
| `prisma:migrate` | `prisma migrate dev` | Local development — apply migrations |
| `test` | `npm run test:typecheck && vitest run --config vitest.unit.config.ts` | Unit test run |
| `test:typecheck` | `tsc --noEmit -p tsconfig.tests.json` | Standalone test type-check |
| `test:integration` | `tsx tests/setup/run-integration.ts` | Integration test run |
| `test:catalog:integration` | `vitest run --config vitest.catalog.integration.config.ts` | Catalog module integration suite |

**Notes:**
- `npm test` runs `test:typecheck` first. A type error fails the run before any test executes.
- The integration suite is not part of `npm test`. Run it explicitly.
- `test:catalog:integration` is a module-specific integration run.

---

## 9. Deployment Environment

| Item | Value |
|---|---|
| Backend hosting | Railway (container) |
| Database | Neon PostgreSQL (serverless) |
| Cache | Upstash Redis (managed) |
| File storage | Cloudinary |
| CI/CD | GitHub Actions — lint, test, build, deploy |
| CI workflow | `.github/workflows/ci.yml` |
| Repository | `github.com/dinajendeya/takaful-ngo-management-system` |

**Environment variables:** the API specification and architecture document do not enumerate the required variables. The conventional set, implied by the dependencies, is:

- `DATABASE_URL` — PostgreSQL connection string (Prisma and `@prisma/adapter-pg`)
- `REDIS_URL` — Redis connection string (`redis`)
- `CLOUDINARY_URL` — or discrete `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` (`cloudinary`)
- JWT signing configuration — secret and expiry values (`jsonwebtoken`)
- `NODE_ENV` and `PORT` — runtime configuration

The exact names and any additional values are recorded in the deployment runbook alongside the Railway service configuration. Create a `.env.example` with the final list.

---

## 10. External Service Dependencies

| Service | Required for | Degraded behaviour if unavailable |
|---|---|---|
| PostgreSQL (Neon) | All persistence | Application cannot serve authenticated or data-reading requests |
| Redis (Upstash) | Caching, rate limiting | Caching falls back to direct database reads; rate limiting may be disabled — verify in the runbook |
| Cloudinary | File uploads | Upload endpoints fail; non-upload endpoints continue |
| GitHub Actions | CI/CD | Deploy manually; lint and test gates are not enforced automatically |

The API specification does not declare the degraded behaviour for Redis or Cloudinary outages. The table above records the expected behaviour derived from each dependency's purpose. Verify the exact implementation in code and record it in the runbook before relying on it.

---

## 11. Client Environment

The current repository is a backend API only. `package.json` declares no frontend build tooling. The architecture document references a Next.js 15 web app in its high-level diagram as the intended client, but the client is not part of this repository.

**Client compatibility:** the API is consumed over HTTP by any client that can send JSON bodies with bearer authentication (or cookies, if cookie transport is used — see section 5). No browser-specific requirements are defined.

---

## 12. Version Pinning

All dependencies are pinned in `package.json` with caret (`^`) ranges. The following majors must not be upgraded without a compatibility review:

| Dependency | Major | Review notes |
|---|---|---|
| `express` | 5.x | Breaking changes vs Express 4; middleware compatibility |
| `prisma` / `@prisma/client` | 7.x | Schema changes require migration review; client generation location is non-default |
| `typescript` | 6.x | Type-check strictness changes between majors |
| `vitest` | 5.x | Test config files must be reviewed |
| `eslint` | 10.x | Flat-config migration and rule changes |
| `zod` | 4.x | Schema syntax and inferred types |
| `bcrypt` | 6.x | Hashing behaviour and cost factor policy |
| `jsonwebtoken` | 9.x | Token signing and verification behaviour |
| `cloudinary` | 1.x | SDK and upload configuration |
| `redis` | 6.x | Client API and connection behaviour |

**Upgrade policy:** caret ranges allow minor and patch updates within a major. Major upgrades require a compatibility review and a revision of this document. The lockfile (not shown here) is the authoritative record of resolved versions.

---

## 13. Assumptions and Constraints

- The production environment provides PostgreSQL, Redis, Cloudinary, and GitHub Actions. The system is not designed to run without them.
- The deployment container has network access to Neon, Upstash, and Cloudinary.
- The Prisma client is generated into `src/generated/prisma/` and must be regenerated on schema changes. The build pipeline must run `prisma generate` before `tsc`.
- `npm test` runs the type-check step before the unit suite; a type error in test sources fails the run before any test executes.
- The integration suite is invoked separately from `npm test`.
- The current repository contains the backend API only; the Next.js client in the architecture diagram is a separate repository or a future addition.
- No PostgreSQL major version is pinned in `package.json`; the engine version is determined by Neon and recorded in the deployment runbook.
- Environment variable names other than the conventional set above are not documented in the current sources and must be confirmed against the deployment configuration.

---

## 14. References

| Document | Purpose |
|---|---|
| `package.json` | Dependency versions and script definitions |
| `docs/architecture.md` | Architecture, stack, backend structure, design principles |
| `docs/authorization.md` | Principals, roles, scoping, gaps |
| `docs/API-specification.md` | Route-level API contract |
| `docs/database/schema.md` and `prisma/schema.prisma` | Database schema |
| `docs/SRS.md` | Top-level SRS and document index |

---

## Change Log

| Version | Date | Author | Change |
|---|---|---|---|
| 1.0 | 2026-12-14 | — | Initial environment and dependencies document. Covers runtime, database, cache, storage, security, HTTP framework, tooling, scripts, deployment, external services, client environment, version pinning, assumptions, and references. |