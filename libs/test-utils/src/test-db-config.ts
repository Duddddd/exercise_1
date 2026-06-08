import { TypeOrmModuleOptions } from '@nestjs/typeorm';

/**
 * Creates a TypeORM configuration for e2e tests with the specified entities.
 * Reads configuration from environment variables (loaded via load-env.ts).
 * Uses synchronize: true to auto-create schema from entities.
 */
export function createTestDbConfig(entities: any[]): TypeOrmModuleOptions {
  return {
    type: 'postgres',
    host: process.env.DATABASE_HOST ?? 'localhost',
    port: parseInt(process.env.DATABASE_PORT ?? '5432', 10),
    username: process.env.DATABASE_USER ?? 'postgres',
    password: process.env.DATABASE_PASSWORD ?? 'postgres',
    database: process.env.DATABASE_NAME ?? 'exercise_db_test',
    entities,
    // synchronize creates/updates the schema automatically — safe for tests
    synchronize: true,
    // Suppress logging in tests unless explicitly debugging
    logging: process.env.DB_LOGGING === 'true',
  };
}
