# My Docker Learning Journey: Containerizing the Takaful Backend

**Project:** Takaful NGO Management System  
**Stack:** Node.js, Express, TypeScript, Prisma 7, PostgreSQL  
**Focus:** Docker fundamentals, Docker Compose, configuration, security, and local development

## 1. Why I Started Learning Docker

While developing Takaful, I wanted a reliable way to run my backend and PostgreSQL together without depending on how each developer's computer is configured. My backend needs Node.js, npm dependencies, a compatible Prisma Client, database migrations, environment variables, and a running PostgreSQL server. Setting these up manually on every machine introduces differences that can cause unexpected failures.

Docker helps me package the environment needed to run my application. Instead of only sharing source code and a list of setup instructions, I can describe the runtime in files that another developer can use to recreate it. This also gives me a practical foundation for integration testing and future deployment.

## 2. What Docker Actually Is

Docker is a platform for building, distributing, and running applications in **containers**. A container is an isolated process environment with its own filesystem view, installed dependencies, and networking configuration. It is **not a complete virtual machine**: containers share the host's kernel through the container runtime. On my Windows computer, Docker Desktop uses a Linux environment, commonly through WSL 2, to run Linux containers.

I learned to distinguish three things:

- **Dockerfile:** Instructions for building an image.
- **Image:** A reusable, layered package containing the application runtime and files.
- **Container:** A running instance of an image.

For Takaful, I build a custom image for my Express backend. PostgreSQL does not need a custom Dockerfile because I can use an existing PostgreSQL image.

### How a build works

When I build the backend image, Docker reads my Dockerfile in order. Each relevant instruction contributes to the image and may be cached. It starts from a Node.js Linux base image, installs system packages, copies project files, installs npm packages, generates Prisma Client, and compiles TypeScript. When I later start a container from that image, its startup command runs the application.

This is an isolated **container environment**, not a separate virtual machine created for every Dockerfile. The build also does not automatically read all of my local environment variables: I must explicitly provide runtime configuration to the container.

## 3. Docker vs. Docker Compose

Docker runs individual containers. **Docker Compose** lets me describe multiple related services in one YAML file and manage them together.

My application needs two main services:

1. **`app`**: my Node.js/Express backend, including the Prisma Client used by my code.
2. **`db`**: a PostgreSQL database server.

Compose creates a shared network, so the backend can reach PostgreSQL by the service name `db`. The database uses a named volume so its data survives normal container replacement.

**A clarification I found important:** I do **not** have a separate “Prisma container” in this setup. Prisma is part of my backend tooling: `prisma generate` runs during image building, and `prisma migrate deploy` runs when the backend container starts. The actual database runs in the PostgreSQL container.

## 4. Preparing My Project

Before running Docker commands, I installed **Docker Desktop** on Windows and made sure its Linux Docker Engine was running. I also checked the scripts already present in my `package.json`:

```json
{
  "type": "module",
  "main": "dist/server.js",
  "scripts": {
    "dev": "tsx watch src/server.ts",
    "build": "tsc",
    "start": "node dist/server.js",
    "prisma:generate": "prisma generate",
    "prisma:migrate": "prisma migrate dev",
    "test:integration": "tsx tests/setup/run-integration.ts"
  }
}
```

These scripts mattered because the Docker image should use **my actual application entry point**, `dist/server.js`, rather than an assumed `dist/index.js`. I also kept my existing integration-test runner rather than replacing it with a different test command.

The files I introduced or configured at the project root were:

```text
takaful-ngo-management-system/
├── Dockerfile
├── docker-compose.yml
├── .dockerignore
├── .env                 # local values; not committed
├── .env.example         # safe template; committed
├── .gitignore
├── package.json
├── package-lock.json
├── prisma/
└── src/
```

The examples below reflect the Docker configuration I worked through. I still need to keep them aligned with my actual `prisma.config.ts`, TypeScript output, and environment-variable names.

## 5. My Backend Dockerfile

I created `Dockerfile` in the project root:

```dockerfile
FROM node:22-slim

RUN apt-get update && apt-get install -y --no-install-recommends openssl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run prisma:generate
RUN npm run build

EXPOSE 3000

CMD ["sh", "-c", "npx prisma migrate deploy && npm start"]
```

### What each instruction does

**`FROM node:22-slim`** selects a Node.js runtime image based on a smaller Debian environment. I need a Node version compatible with my dependencies and Prisma version.

**`RUN apt-get ... openssl`** installs OpenSSL, which can be relevant to Prisma's runtime compatibility. Cleaning the apt lists reduces unnecessary image contents.

**`WORKDIR /app`** sets the working directory **inside** the image. It does not create or modify a folder named `/app` on my Windows host.

**`COPY package*.json ./`** copies the package manifest and lockfile first. This lets Docker reuse the dependency-installation layer when my source code changes but dependencies do not.

**`RUN npm ci`** installs dependencies from `package-lock.json` reproducibly. I need development dependencies in this initial single-stage build because the TypeScript compiler and Prisma CLI are development tools in my project.

**`COPY . .`** copies the remaining files in the build context, excluding entries in `.dockerignore`.

**`RUN npm run prisma:generate`** executes my existing `prisma generate` script to generate the Prisma Client used by the application. It does **not** create database tables.

**`RUN npm run build`** executes `tsc`, compiling my TypeScript backend into JavaScript.

**`EXPOSE 3000`** documents the intended container port. It does not publish that port to Windows by itself.

**`CMD [...]`** specifies the container startup command. `npx prisma migrate deploy` applies pending committed migrations; `&&` starts `npm start` only if migrations succeed. `npm start` runs `node dist/server.js` in my project.

### One Prisma 7 detail I must verify

My dependencies include `@prisma/client`, `@prisma/adapter-pg`, and `prisma` 7.10.1. My Docker build needs the correct Prisma schema and configuration files, and my runtime must receive the database URL. Depending on how `prisma.config.ts` is written, `prisma generate` may also need build-time configuration. I should solve that without copying my real `.env` into the image or hardcoding secrets in the Dockerfile.

## 6. My `.dockerignore` File

I created `.dockerignore` so Docker would not send unnecessary or sensitive local files into the build context:

```gitignore
node_modules
dist
coverage
.git
.gitignore
.env
.env.*
!.env.example
.vscode
.idea
*.log
npm-debug.log*
```

I excluded **`node_modules`** because my Windows-installed dependencies should not overwrite Linux dependencies installed by `npm ci`. I excluded **`dist`** because the image compiles its own output. I excluded Git metadata, editor files, logs, and coverage reports because they are not needed to run my backend.

Most importantly, I excluded **`.env` and other real environment files** to avoid copying secrets into the image. I allowed **`.env.example`** because it contains placeholders rather than credentials.

`.dockerignore` controls what Docker sends to the build. **`.gitignore` is different:** it controls what Git tracks. I need both.

## 7. My Docker Compose Configuration

I created `docker-compose.yml` to define the backend and PostgreSQL services together:

```yaml
services:
  db:
    image: postgres:16-alpine
    restart: unless-stopped
    environment:
      POSTGRES_USER: ${POSTGRES_USER:?POSTGRES_USER is required}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD:?POSTGRES_PASSWORD is required}
      POSTGRES_DB: ${POSTGRES_DB:?POSTGRES_DB is required}
    ports:
      - "127.0.0.1:5432:5432"
    volumes:
      - postgres_data:/var/lib/postgresql/data
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U $$POSTGRES_USER -d $$POSTGRES_DB"]
      interval: 5s
      timeout: 5s
      retries: 10

  app:
    build:
      context: .
      dockerfile: Dockerfile
    restart: unless-stopped
    ports:
      - "3000:3000"
    environment:
      DATABASE_URL: ${DOCKER_DATABASE_URL:?DOCKER_DATABASE_URL is required}
      NODE_ENV: production
      PORT: 3000
      JWT_SECRET: ${JWT_SECRET:?JWT_SECRET is required}
    depends_on:
      db:
        condition: service_healthy

volumes:
  postgres_data:
```

This is my **core example**, not a claim that these are all the environment variables Takaful needs. If my application requires Cloudinary, CORS, or separate access/refresh token secrets, I must pass those exact variable names too.

### Understanding the database service

- **`image: postgres:16-alpine`** uses an existing PostgreSQL image. I do not build PostgreSQL from source.
- **`POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`** initialize the database when its data directory is empty.
- **`127.0.0.1:5432:5432`** makes the database accessible on my Windows machine at port 5432 without publishing it on every network interface.
- **`postgres_data:/var/lib/postgresql/data`** persists database files outside the lifecycle of the container.
- **`healthcheck`** uses `pg_isready` to determine when PostgreSQL is accepting connections.

### Understanding the backend service

- **`build: { context: ., dockerfile: Dockerfile }`** tells Compose how to build my custom backend image.
- **`3000:3000`** publishes the backend port to my computer.
- **`environment`** passes configuration into the running backend container.
- **`depends_on` with `service_healthy`** waits for the database health check before starting the backend. It does not guarantee that the database will never disconnect later.

### Why `db` and not `localhost`?

When my backend runs directly on Windows, it can use `localhost:5432` to reach PostgreSQL through Docker's published port. But when my backend runs **inside its own container**, `localhost` refers to that backend container, not PostgreSQL. Inside the Compose network, I connect to `db:5432` instead.

## 8. How I Handle `.env`, Database URLs, and Secrets

I keep real configuration values in a local **`.env`** file that I do **not** commit. My Compose file refers to them using `${VARIABLE_NAME}` rather than embedding passwords.

A local configuration can follow this pattern, with **illustrative placeholders only**:

```dotenv
POSTGRES_USER=takaful_user
POSTGRES_PASSWORD=REPLACE_WITH_A_STRONG_PASSWORD
POSTGRES_DB=takaful_db

DATABASE_URL="postgresql://takaful_user:REPLACE_WITH_A_STRONG_PASSWORD@localhost:5432/takaful_db?schema=public"
DOCKER_DATABASE_URL="postgresql://takaful_user:REPLACE_WITH_A_STRONG_PASSWORD@db:5432/takaful_db?schema=public"
JWT_SECRET=REPLACE_WITH_A_RANDOM_SECRET
```

I use **`DATABASE_URL`** for tools or application processes running locally, and **`DOCKER_DATABASE_URL`** to supply the container's `DATABASE_URL` through Compose. Both point to the same PostgreSQL service in this example, but use different hostnames because they run in different network contexts. If I use reserved URL characters in my database password, I must URL-encode them in the connection string.

To generate a JWT secret locally, I used the Node.js crypto module:

```bash
node -e "console.log(require('crypto').randomBytes(64).toString('hex'))"
```

I keep the generated value private. If my actual authentication code uses different secret names or separate secrets for access and refresh tokens, I must match that implementation rather than assuming `JWT_SECRET` is the only variable.

### Why I committed `.env.example` instead

I created **`.env.example`** as a safe template with placeholder values. Anyone who wants to run Takaful locally can copy it:

```bash
cp .env.example .env
```

On Windows PowerShell, I can use:

```powershell
Copy-Item .env.example .env
```

Then I replace the placeholders with **my own local PostgreSQL credentials, generated secrets, and any other required application settings**. The database name, username, and password must match the PostgreSQL configuration. Copying the template alone does not create a database or generate secrets.

I commit `Dockerfile`, `docker-compose.yml`, `.dockerignore`, `.gitignore`, and `.env.example`. I do **not** commit `.env`, `.env.test`, or production credentials. If I ever accidentally commit a real secret, I must rotate it; adding the file to `.gitignore` afterward is not enough.

**Security distinction:** Compose environment variables keep secrets out of committed configuration, but they are not a full production secret-management system. Values may still be visible to users with Docker administration access.

## 9. Prisma's Role in My Containers

Prisma is not my database server. PostgreSQL stores the data; Prisma is the ORM and tooling my backend uses to access and manage that database.

I use Prisma in two different phases:

1. **Image build:** `npm run prisma:generate` prepares the generated Prisma Client needed by my code.
2. **Container startup:** `npx prisma migrate deploy` applies pending migration files to the connected PostgreSQL database before `npm start` launches the server.

For local schema development, my existing script runs `prisma migrate dev`. I should use it only against my intended development database. `migrate deploy` is appropriate for applying already-created migrations in deployed environments.

Because Takaful uses Prisma 7 with `@prisma/adapter-pg`, I also need to make sure my runtime database configuration and adapter initialization match my actual source code.

## 10. Commands I Used and What They Mean

I installed Docker Desktop first. After opening it and waiting for the Docker Engine to start, I used PowerShell from my project root.

### Check Docker and validate configuration

```powershell
docker --version
docker compose version
docker info
docker compose config --quiet
```

The first commands check that Docker is installed and that its engine is reachable. `docker compose config --quiet` validates the Compose configuration. **No output from this command usually means validation succeeded; it does not mean containers were created.**

### Start just the database

```powershell
docker compose up -d db
```

This creates and starts the PostgreSQL service in the background. I can then run my backend locally with `npm run dev` if I want a fast development loop.

### Build and start the complete stack

```powershell
docker compose up --build -d
```

`up` creates and starts services, `--build` builds the backend image, and `-d` runs the containers in the background. On the first build, Docker may need internet access to download the Node and PostgreSQL images, Debian packages, and npm dependencies.

### Inspect status and logs

```powershell
docker compose ps
docker compose logs -f app
docker compose logs -f db
```

These show which services are running and help me diagnose startup, migration, or connection problems.

### Stop or remove services

```powershell
docker compose stop
docker compose down
```

`stop` stops containers without removing them. `down` removes Compose-managed containers and networks, but normally keeps named volumes. I avoid `docker compose down -v` unless I intentionally want to delete the database volume and its data.

### A real problem I encountered

My Compose validation succeeded, but my first attempt to run `docker compose up --build -d` failed with an error mentioning `dockerDesktopLinuxEngine` and a missing named pipe. This meant the Docker CLI could not connect to the Linux Docker Engine. It was **not evidence of a TypeScript or Prisma problem**. I needed to open Docker Desktop and make sure the engine was running before trying again.

I should not treat the initial `up` command as a successful build merely because I ran it. The reliable checks are the command result, `docker compose ps`, and the application logs.

## 11. How This Helps My Integration Testing

My existing integration-test command is:

```json
"test:integration": "tsx tests/setup/run-integration.ts"
```

I kept this custom runner because it may already load test environment variables, prepare a test database, and execute Vitest. I should inspect that script before changing the workflow.

For integration tests that create or delete Takaful records, I want a **separate test database** rather than using the same database as normal development. That matters especially for donation, allocation, and financial workflows where tests modify related records. Docker can provide an isolated PostgreSQL test service, but the exact setup should follow my existing runner rather than duplicate its responsibilities.

## 12. What I Learned

This exercise changed how I think about running a backend. My application is not just TypeScript files: it depends on a runtime, packages, generated Prisma code, database connectivity, migrations, and configuration. Docker lets me describe those dependencies in a reproducible way, while Docker Compose lets me run the related services as one system.

The most important distinctions I learned are:

- An **image** is the built package; a **container** is its running instance.
- A container is isolated, but it is **not** a full virtual machine.
- A **Dockerfile** builds my backend image; **Compose** coordinates my backend and PostgreSQL.
- Prisma is part of my backend's tooling, **not a separate database container**.
- Inside Compose, the backend uses **`db:5432`**, not `localhost:5432`.
- `.dockerignore` protects the build context; `.gitignore` protects my repository from tracking local secrets.
- `.env.example` documents required configuration without exposing real values.
- A passing Compose configuration check is **not** the same as a successful container build or a running application.

My next improvement will be to verify the complete configuration against my actual Prisma 7 files and integration-test runner, then consider a multi-stage image and a more deliberate migration step for production. For now, I have a clearer understanding of how to package and orchestrate the services that Takaful needs.
