
## My Tooling: Vitest & Supertest

### Vitest
I chose **Vitest** as my test runner. It's incredibly fast, built for Vite, and the syntax is almost identical to Jest. 
I use it to define my `describe` blocks, `it` blocks, and assertions (`expect(result).toBe(true)`).

### Supertest
For integration tests, I use **Supertest**. It allows me to spin up a dummy Express app and fire real HTTP requests at it without needing to actually run the server on a port.
```typescript
const response = await request(app)
  .post("/api/salaries/payments/1/pay")
  .set("Authorization", `Bearer ${adminToken}`)
  .send(payload);

  The Setup File
Every integration test needs a clean database. Otherwise, tests will fail because a previous test already created a user with email: admin@test.com.
I created tests/setup/integration.ts to run before every test suite. It drops all tables, resets the auto-increment IDs, and ensures a perfect clean slate.

Where I Went Wrong (And How I Fixed It)
When I first started, I wrote a massive integration test for the Financial module that tested everything. It took 10 seconds to run, and if it failed, I had no idea if the issue was in the Zod schema, the Express route, or the Prisma query.

The Fix: I split them up.

If I need to test Zod validation (e.g., "rejecting negative numbers"), I do it in an Integration test (because the validate middleware only runs on routes).

If I need to test business rules (e.g., "insufficient funds"), I do it in a Unit test (by mocking the Prisma balance calculation).

Testing changed how I write code. I no longer write a controller and then write a test. I write the test first to define what the controller should do, and then I build it to make the test pass.

Organizing the Test Architecture
As the application grew to over 5 modules, I realized that putting all tests in one folder was a nightmare. I adopted the Feature-First testing structure, mirroring my src folder.

text
tests/
├── builders/       <-- Reusable data factories (e.g., createTestUser)
├── setup/          <-- Global test configs (DB cleaning)
└── modules/
    ├── financial/
    │   ├── transactions/
    │   │   ├── unit/
    │   │   └── integration/
    │   └── expenses/
    └── inventory/
By keeping tests physically close to the modules they test, I can find them instantly. If I'm working on the Distribution module, I don't have to hunt through a massive tests/integration/ folder.

The Secret Weapon: Test Builders
The biggest breakthrough in my testing journey was discovering Test Builders (also known as Factories).

In the beginning, my integration tests looked like this:

typescript
// The messy way
const user = await prisma.user.create({ data: { email: "test@test.com", passwordHash: "123", role: "ADMIN", branchId: null } });
const branch = await prisma.branch.create({ data: { name: "Test Branch", governorate: "RAFAH" } });
This was terrible. If I added a required field to the User model (like phoneNumber), every single test would break with a TypeScript error.

The Solution: I created a tests/builders/ directory.
Now, I have createTestUser(), createTestFinancialAccount(), and createTestDonation().
These builders automatically generate randomUUID() emails, hash passwords, and provide default values for required fields.

If my schema changes, I only update the builder once, and all 100+ tests keep working perfectly.

The "Aha!" Moments (Lessons Learned)
Lesson 1: Do Not Test the Framework
In my early days, I wrote a test that checked if Prisma's findUnique returned a user. I was literally testing if Prisma worked.
The Rule: Only test your business logic. If a library like Express or Prisma has a bug, they will fix it. You need to test the rules you wrote.

Lesson 2: Middleware Belongs in Integration Tests
I used to test my validate middleware inside my service unit tests. That was a mistake. The service layer doesn't know about HTTP requests (req, res).
Now, I test Zod validation and RBAC middleware strictly using Integration tests (Supertest). I assert that a bad payload returns a 400 Bad Request and a bad role returns a 403 Forbidden.

Lesson 3: Mocking the Database is Hard (But Necessary)
For Unit tests, mocking Prisma using vi.mock() was initially very difficult.
I had to learn how to mock chained methods (e.g., prisma.user.findMany().count()).
But I learned that Unit tests should only mock the repository layer, not the whole database. By separating my repositories from my services, mocking became much easier.

Lesson 4: Concurrency is Terrifying (But Fun)
Writing the race condition test for the Financial ledger was the most stressful part of this project.
I set up an account with exactly $100, and fired two $80 transfers at the exact same time. Watching the test pass, proving that my FOR UPDATE locks worked and the balance was exactly $20 (not -$60), was one of the most rewarding moments of my development journey.

Final Thoughts on Testing
Writing tests feels like a waste of time when you are building the first feature. It doubles the amount of code you have to write.
But when you have 30 files, 10 database models, and complex state machines, tests are the only thing keeping the project from collapsing under its own weight.

I no longer fear refactoring. If I want to change the entire Distribution service to a different architecture, I just run npm run test. If the green checkmarks appear, I know my system is still safe.