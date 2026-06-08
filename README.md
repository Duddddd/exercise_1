# Exercise 1 — Nx + NestJS + Fastify Monorepo

A monorepo containing two independent NestJS services built on Fastify, orchestrated by Nx, sharing a common TypeORM database library.

---

## Workspace structure

```
exercise_1/
├── apps/
│   ├── service1/          # Users service  (port 3001)
│   └── service2/          # Products service (port 3002)
└── libs/
    └── database/          # Shared TypeORM entities & DB config (@exercise1/database)
```

### Tech stack

| Layer | Technology |
|---|---|
| Monorepo / build system | [Nx](https://nx.dev) |
| Application framework | [NestJS](https://nestjs.com) |
| HTTP engine | [Fastify](https://fastify.dev) |
| ORM | [TypeORM](https://typeorm.io) |
| Database | PostgreSQL |
| Language | TypeScript |

---

## Prerequisites

- Node.js 18+
- npm 9+
- PostgreSQL running locally (or update `.env` to point elsewhere)

---

## Project setup

```bash
npm install
```

### Environment configuration

Copy the example environment files and configure them for your setup:

```bash
# Root environment files
cp .env.example .env
cp .env.test.example .env.test

# Service-specific environment files
cp apps/service1/.env.example apps/service1/.env
cp apps/service2/.env.example apps/service2/.env
```

The project uses a hybrid env file setup:

| File | Purpose |
|---|---|
| `.env` | Shared config — DB credentials, `NODE_ENV` |
| `apps/service1/.env` | Service1-specific config — `PORT` |
| `apps/service2/.env` | Service2-specific config — `PORT` |

Each service loads its own file first, then falls back to the root `.env`. Service-specific values take priority over shared ones.

**Root `.env`** (shared):
```
DATABASE_HOST=localhost
DATABASE_PORT=5432
DATABASE_USER=postgres
DATABASE_PASSWORD=postgres
DATABASE_NAME=exercise_db
NODE_ENV=development
```

**`apps/service1/.env`**:
```
PORT=3001
```

**`apps/service2/.env`**:
```
PORT=3002
```

---

## Running the services

Each service runs independently on its own port.

```bash
# Service 1 — Users (port 3001)
npm run serve:service1

# Service 2 — Products (port 3002)
npm run serve:service2
```

Or using Nx directly:

```bash
npx nx serve service1
npx nx serve service2
```

---

## Building

```bash
# Build all services
npm run build

# Build a specific service
npm run build:service1
npm run build:service2
```

---

## Testing

### Quick start

```bash
# One-time setup: create test database
psql -U postgres -c "CREATE DATABASE exercise_db_test;"

# Run all tests
npm run test:all
```

### Test types

| Type | Command | Database |
|---|---|---|
| Unit tests | `npm run test` | Mocked (no DB) |
| E2e tests | `npm run test:e2e` | Real PostgreSQL |
| All tests | `npm run test:all` | Both |

### Detailed testing guide

See **[TESTING.md](./TESTING.md)** for:
- Detailed setup instructions
- Test architecture and conventions
- Troubleshooting common issues
- CI/CD integration examples

---

## Database migrations

```bash
# Run pending migrations
npm run migration:run

# Revert last migration
npm run migration:revert

# Generate a new migration from entity changes
npm run migration:generate -- migrations/MigrationName

# Create a blank migration
npm run migration:create -- migrations/MigrationName
```

---

## Shared database library

Both services import entities and database config from `@exercise1/database`:

```typescript
import { User, Product, databaseConfig } from '@exercise1/database';
```

The library lives at `libs/database/src/` and exports:
- `User` — TypeORM entity (table: `users`)
- `Product` — TypeORM entity (table: `products`)
- `databaseConfig` — NestJS `ConfigModule` database factory

---

## Useful Nx commands

```bash
# Visualize the project dependency graph
npx nx graph

# Run a target on all projects
npx nx run-many --target=test

# See what would be affected by your changes
npx nx affected --target=test
```

---

## License

MIT
