# CI/CD and GitHub Actions 


This document summarizes what I learned about CI/CD, GitHub Actions, workflows, pipelines, and how I plan to use them in my own project.

---

# The Problem CI Was Created to Solve

Imagine several developers working on the same backend application.

One developer is working on Family Management.

Another developer is working on User Management.

Another developer is working on Branch Management.

Everyone pushes code and opens pull requests.

Without automation, every merge creates uncertainty:

- Does the project still build?
- Did someone introduce TypeScript errors?
- Did Prisma schema changes break anything?
- Does ESLint still pass?
- Do tests still work?

Checking all these things manually becomes repetitive and error-prone.

CI was created to automate this verification process.

---

# What is Continuous Integration (CI)?

Continuous Integration is the practice of automatically validating code whenever changes are pushed or a pull request is created.

Instead of relying on developers to manually verify everything, a CI pipeline acts as an automated reviewer.

A typical flow looks like this:

```text
Developer Pushes Code
          ↓
GitHub Starts Workflow
          ↓
Install Dependencies
          ↓
Validate Prisma
          ↓
Lint Code
          ↓
Build Project
          ↓
(Optional) Run Tests
          ↓
Pass or Fail
```

The goal of CI is simple:

> Keep the main branch healthy and prevent broken code from being merged.

---

# What is Continuous Delivery (CD)?

Continuous Delivery extends the CI pipeline.

After validation succeeds, the application becomes deployment-ready.

The deployment itself usually requires manual approval.

Example:

```text
Code Push
    ↓
CI Validation
    ↓
Ready To Deploy
    ↓
Manual Approval
    ↓
Production
```

---

# What is Continuous Deployment?

Continuous Deployment takes automation a step further.

After all validations succeed, deployment happens automatically.

Example:

```text
Code Push
    ↓
Validation
    ↓
Deployment
    ↓
Production
```

As a junior backend developer, Continuous Integration is my immediate priority. Continuous Deployment can come later after I gain experience with VPS deployment, and production environments.

---

# What is a Pipeline?

A pipeline is simply a sequence of automated steps executed by the CI/CD system.

Example pipeline:

```text
Install Dependencies
        ↓
Validate Prisma
        ↓
Lint Code
        ↓
Build Project
        ↓
Run Tests
```

Each step must succeed before the next one starts.

If a step fails, the entire pipeline fails.

---

# Visual Overview of a CI/CD Pipeline

![Flowchart of the Takaful NGO Management System CI/CD pipeline: a code push triggers validation, followed by deployment to production. GitHub Actions currently validates Prisma schemas, runs linting, and builds the application; tests and deployment are planned for later.](../assets/learning-journey/ci-cd-and-github-actions/ci-cd-pipeline.png)

*Figure 1. CI/CD workflow for my Takaful NGO Management System. GitHub Actions automatically validates Prisma schemas, runs linting, builds the application, and will eventually execute tests before deployment workflows are introduced.*

# What is GitHub Actions?

GitHub Actions is GitHub's built-in CI/CD platform.

It allows me to create workflows that automatically run whenever specific events occur.

Examples of events:

- A pull request is opened
- Code is pushed
- A branch is merged
- A manual action is triggered

GitHub Actions is implemented using YAML workflow files stored inside the repository.

---

# Where GitHub Looks for Workflows

GitHub automatically scans the following directory:

```text
.github/workflows/
```

For my project, the structure will be:

```text
takaful-ngo-management-system/
│
├── src/
├── prisma/
├── package.json
├── tsconfig.json
└── .github/
    └── workflows/
        └── ci.yml
```

Every workflow placed inside the `workflows` folder becomes available under the Actions tab in GitHub.

---

# Understanding GitHub Actions Syntax

A workflow is composed of:

- Events
- Jobs
- Steps
- Actions

---

## Events

Events tell GitHub when to start a workflow.

Example:

```yaml
on:
  pull_request:
```

Meaning:

> Run this workflow whenever a pull request is created or updated.

Another example:

```yaml
on:
  push:
```

Meaning:

> Run this workflow whenever code is pushed.

---

## Jobs

Jobs represent major units of work.

Example:

```yaml
jobs:
  verify:
```

The job name can be anything.

Examples:

```yaml
jobs:
  build:
```

```yaml
jobs:
  test:
```

```yaml
jobs:
  verify:
```

---

## Steps

Steps are the individual tasks inside a job.

Example:

```yaml
steps:
```

Each step executes one action.

Examples:

```yaml
- run: npm install
```

```yaml
- run: npm run build
```

```yaml
- run: npm run lint
```

---

# Understanding "uses"

One thing that confused me initially was:

```yaml
- uses: actions/checkout@v4
```


I learned that `uses` means:

> Reuse an existing GitHub Action created by someone else.  
> The purpose of this action is to download my repository files to the GitHub runner machine.

Without it, the runner would not have access to:

```text
src/
package.json
prisma/
tsconfig.json
```

and none of my commands would work.

## Understanding actions/setup-node@v4

>Same here, this action will install Node.js on the runner machine.

Without it, commands such as:

```bash
npm install
```

or

```bash
npm run build
```

would fail because Node.js would not exist in the environment.

---

# What is Linting?

Linting is not testing. It is a code quality inspection process.

A linter checks for:

- Bad practices
- Style violations
- Unused variables
- Incorrect formatting
- Potential mistakes

Example:

```ts
let user = await getUser();
```

If `user` is never used:

```text
'user' is declared but never used
```

ESLint will report an issue.

For my TypeScript backend, ESLint acts as an automated code reviewer.

---

# Why Prisma Validation Matters

Since my project heavily uses Prisma, validating the schema should be part of CI.

Example:

```bash
npx prisma validate
```

This command checks:

- Relations
- Models
- Attributes
- Schema consistency

before code gets merged.

---

# Prisma Client Generation

Prisma also requires client generation.

Example:

```bash
npx prisma generate
```

This generates the typed Prisma Client based on my schema.

Without it, parts of the application may fail to build correctly.

---

# My Current CI Workflow

This is the workflow I plan to use for my Takaful NGO Management System. [See here](../../.github/workflows/ci.yml)

```yaml
name: Backend CI

on:
  pull_request:
  push:
    branches:
      - develop
      - main

jobs:
  verify:
    runs-on: ubuntu-latest

    steps:
      - name: Checkout Repository
        uses: actions/checkout@v4

      - name: Setup Node
        uses: actions/setup-node@v4
        with:
          node-version: 22
          cache: npm

      - name: Install Dependencies
        run: npm ci

      - name: Validate Prisma Schema
        run: npx prisma validate

      - name: Generate Prisma Client
        run: npx prisma generate

      - name: Run ESLint
        run: npm run lint

      - name: run test
        run: npm run test

      - name: Build Application
        run: npm run build
```

---

# CI running test

```yaml
- run: npm test
```

GitHub Actions does not generate tests.

It only executes them.

---

# Final Takeaway

The biggest lesson I learned is that CI/CD is not primarily about deployment.

Its first purpose is confidence.

A CI pipeline automatically verifies that my Takaful NGO Management System:

- Installs correctly
- Has a valid Prisma schema
- Follows coding standards
- Builds successfully

before changes are merged.

GitHub Actions is simply the automation engine that runs these checks.
