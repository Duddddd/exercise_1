# Testing Guide

This document explains how to run and understand the test suite for this Nx monorepo.

---

## Overview

The project has two types of tests:

| Test Type | Location | Database | Speed | Command |
|---|---|---|---|---|
| **Unit tests** | `src/**/*.spec.ts` | Mocked (no DB) | Fast (~1-2s) | `npm run test` |
| **E2e tests** | `test/**/*.e2e-spec.ts` | Real PostgreSQL | Slower (~3-5s) | `npm run test:e2e` |

---

## Unit Tests

Unit tests are isolated, fast, and require no external dependencies.

### Running unit tests

```bash
# All services
npm run test

# Single service
npm run test:service1
npm run test:service2

# With coverage
npx nx test service1 --coverage
```

### What they test

- Individual class logic (services, controllers)
- Input validation
- Error handling
- Dependencies are **mocked** with Jest

### Example

```typescript
const mockRepository = {
  findOne: jest.fn(),
  save: jest.fn(),
};
// No real DB — just verifies the service logic works
```

---

## E2e Tests (Integration Tests)

E2e tests run against a **real PostgreSQL database** and test the full HTTP → Service → Database flow.

### One-time setup

Before running e2e tests for the first time, create the test database:

```bash
psql -U postgres -c "CREATE DATABASE exercise_db_test;"
```

**You only need to do this once.** The schema is auto-created by TypeORM when tests start (`synchronize: true`). Each test clears its tables in `beforeEach`, so the DB can be reused forever.

### Running e2e tests

```bash
# All services
npm run test:e2e

# Single service
npm run test:e2e:service1
npm run test:e2e:service2

# Or with Nx directly
npx nx run service1:test-e2e
```

### What they test

- Real HTTP requests via Fastify's `app.inject()`
- Real TypeORM queries against PostgreSQL
- Request validation (pipes, DTOs)
- Database constraints (unique emails, foreign keys)
- End-to-end error propagation (404, 409, 400)

### Example

```typescript
// Real DB — verifies both API and database behavior
const res = await app.inject({
  method: 'POST',
  url: '/users',
  payload: { email: 'test@example.com', name: 'Test' },
});

const inDb = await userRepo.findOne({ where: { email: 'test@example.com' } });
expect(inDb).not.toBeNull(); // ✅ actually in the database
```

---

## How e2e tests avoid pollution

**Problem:** If tests run in parallel, they can write to the same database rows and interfere with each other.

**Solution:** `maxWorkers: 1` in `jest.e2e.config.ts` forces tests to run serially (one at a time).

```typescript
// jest.e2e.config.ts
maxWorkers: 1,  // ← no parallel execution
```

Additionally, each test calls `repo.clear()` in `beforeEach`, which truncates the table before every test. This ensures tests are fully independent.

---

## Database configuration

E2e tests use `.env.test` at the root:

```bash
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_USER=postgres
DATABASE_PASSWORD=postgres
DATABASE_NAME=exercise_db_test  # ← separate from dev DB
NODE_ENV=test
```

The test database is loaded via `setupFiles` in `jest.e2e.config.ts`:

```typescript
setupFiles: ['<rootDir>/test/load-env.ts'],
```

This ensures `process.env` is populated before the tests initialize TypeORM.

---

## Running all tests at once

```bash
npm run test:all
```

This runs unit tests first, then e2e tests. Total time: ~5-10 seconds.

---

## Cleanup and maintenance

### Resetting the test database

If you want to completely wipe and recreate the test DB:

```bash
# Drop the database
psql -U postgres -c "DROP DATABASE exercise_db_test;"

# Recreate it
psql -U postgres -c "CREATE DATABASE exercise_db_test;"
```

The schema will be auto-recreated the next time you run e2e tests.

### Viewing test data

During development, you can inspect the test database:

```bash
psql -U postgres -d exercise_db_test -c "SELECT * FROM users;"
```

**Note:** The `beforeEach` hook clears the tables after every test, so you'll only see data if you pause a test mid-execution.

---

## Common issues

### "database exercise_db_test does not exist"

**Cause:** You haven't created the test database yet.

**Fix:**
```bash
psql -U postgres -c "CREATE DATABASE exercise_db_test;"
```

### "Connection refused" / "ECONNREFUSED"

**Cause:** PostgreSQL is not running.

**Fix:**
```bash
# macOS (Homebrew)
brew services start postgresql

# Linux (systemd)
sudo systemctl start postgresql

# Check if it's running
psql -U postgres -c "SELECT version();"
```

### Tests pass locally but fail in CI

**Cause:** CI doesn't have the test database created, or Postgres isn't running.

**Fix (CI):** Add a step to create the DB before running tests:
```yaml
- run: psql -U postgres -h localhost -c "CREATE DATABASE exercise_db_test;"
- run: npm run test:e2e
```

### "FATAL: role 'postgres' does not exist"

**Cause:** Your PostgreSQL installation uses a different superuser name (common on some Linux distros).

**Fix:** Update `.env.test` to use the correct username (e.g., `DATABASE_USER=myuser`).

---

## Architecture notes

### Why `synchronize: true` for tests?

```typescript
// test e2e spec
const DB_CONFIG = {
  synchronize: true,  // ← auto-creates tables from entities
};
```

In production, you use migrations (`synchronize: false`). But for tests, `synchronize: true` is safe and convenient:
- No need to run migrations before every test
- Schema is always up-to-date with your entities
- Tests are faster to set up

### Why separate jest configs?

| Config | Purpose |
|---|---|
| `jest.config.ts` | Unit tests — no DB, fast, parallel |
| `jest.e2e.config.ts` | E2e tests — real DB, slower, serial |

This separation lets you:
- Run unit tests frequently without waiting for the DB
- Run e2e tests only when you need full integration verification
- Cache unit test results in Nx (they're deterministic)

### Unit vs e2e — when to use each?

| Scenario | Use |
|---|---|
| Testing service logic | Unit test |
| Testing error handling | Unit test |
| Testing validation pipes | E2e test |
| Testing DB queries | E2e test |
| Testing unique constraints | E2e test |
| Quick feedback loop | Unit test |
| Pre-deploy smoke test | E2e test |

A good rule of thumb: write unit tests first, add e2e tests for critical paths.

---

## CI/CD integration

Example GitHub Actions workflow:

```yaml
name: Test

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest

    services:
      postgres:
        image: postgres:16
        env:
          POSTGRES_PASSWORD: postgres
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
        ports:
          - 5432:5432

    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: 18

      - run: npm ci
      - run: psql -h localhost -U postgres -c "CREATE DATABASE exercise_db_test;"
        env:
          PGPASSWORD: postgres

      - run: npm run test:all
```

---

## Summary

| Command | What it does |
|---|---|
| `npm run test` | Unit tests (fast, no DB) |
| `npm run test:e2e` | E2e tests (real DB required) |
| `npm run test:all` | Both unit + e2e |
| `npx nx test service1` | Unit tests for service1 only |
| `npx nx run service1:test-e2e` | E2e tests for service1 only |

**First time setup:**
```bash
psql -U postgres -c "CREATE DATABASE exercise_db_test;"
```

**Then run:**
```bash
npm run test:all
```

That's it. Happy testing!
