# Git and GitHub 

## Introduction

Professional development is not just about creating features. It is also about tracking changes, collaborating with other developers, reviewing code, recovering from mistakes, and safely releasing software.

This is where Git and GitHub become essential.

Before learning them, I thought Git and GitHub were the same thing. They are not. Let's see together.

---

# What is Git?

Git is a Version Control System (VCS).

A Version Control System means it tracks changes made to files over time.

Think of Git as a time machine for my project.

Every time I make meaningful progress, I can create a snapshot of the project.

Example:

```text
Version 1
Family module created

Version 2
doc Address support added

Version 3
Family requests implemented

Version 4
Approval workflow fixed
```

Git keeps a complete history of these changes.

If I break something tomorrow, Git can restore the code from yesterday.

Without Git:

```text
project-final
project-final-v2
project-final-fixed
project-final-fixed-final
project-final-fixed-final-really-final
```

With Git:

```text
One repository
Complete history
```

---

# Why Developers Need Git

Git solves several problems.

## Tracking History

I can see:

- Who changed a file
- When it changed
- Why it changed

For example:

```text
Family Service modified
```

Git can tell me:

```text
Modified by Mahmoud
2026-11-20
Added family request workflow
```

---

## Undoing Mistakes

Suppose I accidentally delete:

```text
family.service.ts
```

Without Git:

```text
Potential disaster
```

With Git:

```bash
git restore family.service.ts
```

Problem solved.

---

## Collaboration

Multiple developers can work on the same project safely.

Example:

```text
Developer A
Family Module

Developer B
User Module

Developer C
Branch Module
```

Git allows everyone to work independently and merge changes later.

---

# What is GitHub?

GitHub is not Git.

GitHub is a cloud platform that hosts Git repositories.

Think of it this way:

```text
Git = Technology

GitHub = Service
```

---

# Git vs GitHub

## Visual Comparison: Git vs GitHub

![Git vs GitHub](../assets/learning-journey/git-and-github/git-vs-github.png)

*Figure 1. High-level comparison between Git and GitHub. Git is the distributed version control system running on my machine, while GitHub provides repository hosting, collaboration, pull requests, code reviews, and CI/CD capabilities.*

## Git

Runs locally.  

Installed on my machine.

```bash
git commit
git branch
git merge
git checkout
```

Git works even without internet.

---

## GitHub

Runs online.

Provides:

- Repository hosting
- Collaboration
- Pull Requests
- CI/CD
- Code Reviews
- Issues
- Discussions

GitHub requires Git.

Git does not require GitHub.

---

# What Happens in My Project?

I write code locally:

```text
Takaful NGO Management System
```

Git stores versions on my machine.

Then:

```bash
git push
```

uploads those versions to GitHub.

Flow:

```text
Local Project
      ↓
Git
      ↓
GitHub
```

---

# What is a Repository?

A Repository (Repo) is the project managed by Git.

Example:

```text
takaful-ngo-management-system
```

Repository contains:

```text
Source Code
Commits
Branches
History
```

---

# What is a Commit?

A commit is a snapshot of the project at a specific moment.

it is just like saving a game in a video game.

Whenever I finish meaningful work:

```bash
git commit
```

creates a checkpoint.

Example history:

```text
Commit 1
Create Family Schema

Commit 2
Add Family Repository

Commit 3
Add Family Service

Commit 4
Implement Family Requests
```

Each commit can be revisited later.

---

# What Makes a Good Commit?

A commit should represent one logical change.

Bad:

```text
update project
```

Good:

```text
feat: add family creation workflow
```

---

Bad:

```text
fix stuff
```

Good:

```text
fix: prevent duplicate family national numbers
```

---

# Most Common Professional Commit Types

## feat

| keyword | purpose | Example |
|------------|------------|------------|
| feat | New functionality | `feat: add family request approval workflow` |
| fix | Bug fix | `fix: handle missing family address during update` |
| Refactor | Code improvement without changing behavior | `refactor: extract family validation into dedicated service` |
| doc | Documentation changes | `docs: add family request workflow documentation` |
| test | Adding or updating tests | `test: add unit tests for family service` |
| build | Build system changes | `build: update docker image version` |
| ci | CI/CD changes | `ci: add github actions workflow` |
| perf | performance imporvement | `perf: optimize family search query` |

# What is the Git Staging Area?

## Visualizing the Git Lifecycle

![Git Stages and Repository Flow](../assets/learning-journey/git-and-github/git-github-stages.png)

*Figure 2. Complete Git workflow showing how changes move from the Workspace to the Staging Area, then into the Local Repository through commits, and finally to the Remote Repository through pushes. The diagram also illustrates fetch, pull, merge, and rebase operations.*

---

# State 1: Working Directory

Files I am editing.

Example:

```text
family.service.ts
```

I modify:

```text
createFamily()
```

At this moment:

```text
Changes are not staged.
```

---

# State 2: Staging Area

I tell Git:

```text
I want these changes in the next commit.
```

Command:

```bash
git add family.service.ts
```

Now file moves into staging.

---

# State 3: Commit

I save the staged changes.

Command:

```bash
git commit -m "feat: add family creation workflow"
```

Now Git creates a snapshot.

---


# Most Important Git Commands

## Check Status

```bash
git status
```

Shows:

- Modified files
- Staged files
- Current branch

I run this constantly.

---

## Stage One File

```bash
git add family.service.ts
```

---

## Stage Everything

```bash
git add .
```

---

## Commit

```bash
git commit -m "feat: add family creation workflow"
```

---

## Show History

```bash
git log
```

---

## Show Compact History

```bash
git log --oneline
```

---

## Restore File

```bash
git restore family.service.ts
```

Discard local changes.

---

## Pull Latest Changes

```bash
git pull
```

Download changes from GitHub.

---

## Push Changes

```bash
git push
```

Upload commits to GitHub.

---

# What is a Branch?

A branch is an independent line of development.

Think:

```text
Alternative timeline
```

for the project.

---

Instead of changing:
``
main
`` directly,

I create:

```text
feature/family-module
```

and work there safely.

---

# Why Branches Matter

**Without branches:**
``
Everyone changes main
`` which is a mess.

**With branches:**
``
main
`` only
Stable code.

---

# Common Branch Names

### main

Production-ready code. The most important branch.

---

### develop

Integration branch, which isommon in larger projects.

Features merge here first.

---

### feature/*

New feature.

```text
feature/family-module
feature/family-requests
feature/branch-management
```

---

### fix/*

Bug fixes.


```text
fix/address-validation
fix/family-transfer
```

---

## hotfix/*

Emergency production fixes.

```text
hotfix/login-failure
```

---

### refactor/*

Code improvement.


```text
refactor/family-service
```

---

# Branch Workflow for My Project

A realistic workflow for my Takaful system:

```text
main
```

Contains stable code.

---

Create branch:

```bash
git checkout -b feature/family-requests
```

Implement:

```text
Family Request Repository
Family Request Service
Approval Workflow
```

Commit:

```bash
git commit -m "feat: add family request approval workflow"
```

Push:

```bash
git push origin feature/family-requests
```

Open Pull Request.

---

# What is a Pull Request?

A Pull Request (PR) is a proposal to merge branches.

Example:

```text
feature/family-requests
            ↓
          PR
            ↓
          develop
```

The PR allows:

- Code Review
- CI Validation
- Team Discussion

before merging.

---

# The Workflow I Should Follow as a Backend Developer

Whenever I start a task:

```bash
git checkout develop
git pull
```

---

Create feature branch:

```bash
git checkout -b feature/family-assessment
```

---

Implement feature.

---

Check changes:

```bash
git status
```

---

Stage:

```bash
git add .
```

---

Commit:

```bash
git commit -m "feat: add family assessment workflow"
```

---

Push:

```bash
git push origin feature/family-assessment
```

---

Create Pull Request.

---

GitHub Actions runs CI.

---

If CI passes:

```text
Merge Pull Request
```

---

# My Biggest Takeaway

Git is not just a tool for saving code.

Git is the foundation of professional software development.

Git allows me to:

- Track history
- Undo mistakes
- Collaborate safely
- Review changes
- Build CI/CD pipelines
- Maintain project quality

GitHub builds on top of Git by providing collaboration, code review, pull requests, and automation through GitHub Actions.

As my Takaful NGO Management System grows, Git and GitHub are what allow me to confidently evolve the codebase without losing control of previous work, breaking teammates' changes, or deploying unstable code.