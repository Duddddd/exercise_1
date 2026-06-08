import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import {
  FastifyAdapter,
  NestFastifyApplication,
} from '@nestjs/platform-fastify';
import { ValidationPipe } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { UsersModule } from '../src/app/users/users.module';
import { User } from '@exercise1/database';
import { createTestDbConfig } from '@exercise1/test-utils';

describe('Users API (e2e)', () => {
  let app: NestFastifyApplication;
  let userRepo: Repository<User>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [TypeOrmModule.forRoot(createTestDbConfig([User])), UsersModule],
    }).compile();

    app = moduleFixture.createNestApplication<NestFastifyApplication>(
      new FastifyAdapter(),
    );
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );

    await app.init();
    await app.getHttpAdapter().getInstance().ready();

    userRepo = moduleFixture.get<Repository<User>>(getRepositoryToken(User));
  });

  afterAll(async () => {
    await app.close();
  });

  // Wipe the table before each test so tests are fully independent
  beforeEach(async () => {
    await userRepo.clear();
  });

  // ─── helpers ──────────────────────────────────────────────────────────────

  async function createUser(
    data: { email: string; name: string } = {
      email: 'test@example.com',
      name: 'Test User',
    },
  ): Promise<User> {
    const res = await app.inject({
      method: 'POST',
      url: '/users',
      payload: data,
    });
    return res.json() as User;
  }

  // ─── GET /users/health ────────────────────────────────────────────────────

  describe('GET /users/health', () => {
    it('200 – returns health status with postgresql connectivity', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/users/health',
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body).toEqual({
        status: 'ok',
        service: 'users',
        dependencies: {
          postgresql: 'connected',
        },
      });
    });
  });

  // ─── POST /users ──────────────────────────────────────────────────────────

  describe('POST /users', () => {
    it('201 – creates a user and persists it to the DB', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/users',
        payload: { email: 'new@example.com', name: 'New User' },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.id).toBeDefined();
      expect(body.email).toBe('new@example.com');
      expect(body.name).toBe('New User');

      const inDb = await userRepo.findOne({ where: { email: 'new@example.com' } });
      expect(inDb).not.toBeNull();
      expect(inDb!.id).toBe(body.id);
    });

    it('409 – rejects a duplicate email', async () => {
      await createUser({ email: 'dup@example.com', name: 'First' });

      const res = await app.inject({
        method: 'POST',
        url: '/users',
        payload: { email: 'dup@example.com', name: 'Second' },
      });

      expect(res.statusCode).toBe(409);
      expect(await userRepo.count()).toBe(1);
    });

    it('400 – rejects an invalid email', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/users',
        payload: { email: 'not-an-email', name: 'User' },
      });

      expect(res.statusCode).toBe(400);
    });

    it('400 – rejects a missing name', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/users',
        payload: { email: 'no-name@example.com' },
      });

      expect(res.statusCode).toBe(400);
    });
  });

  // ─── GET /users ───────────────────────────────────────────────────────────

  describe('GET /users', () => {
    it('200 – returns an empty array when no users exist', async () => {
      const res = await app.inject({ method: 'GET', url: '/users' });

      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual([]);
    });

    it('200 – returns all users ordered by createdAt DESC', async () => {
      await createUser({ email: 'a@example.com', name: 'A' });
      await createUser({ email: 'b@example.com', name: 'B' });

      const res = await app.inject({ method: 'GET', url: '/users' });

      expect(res.statusCode).toBe(200);
      const body = res.json() as User[];
      expect(body).toHaveLength(2);
      // Most recently created should be first
      expect(new Date(body[0].createdAt).getTime()).toBeGreaterThanOrEqual(
        new Date(body[1].createdAt).getTime(),
      );
    });
  });

  // ─── GET /users/:id ───────────────────────────────────────────────────────

  describe('GET /users/:id', () => {
    it('200 – returns the correct user', async () => {
      const created = await createUser();

      const res = await app.inject({
        method: 'GET',
        url: `/users/${created.id}`,
      });

      expect(res.statusCode).toBe(200);
      expect(res.json().id).toBe(created.id);
      expect(res.json().email).toBe(created.email);
    });

    it('404 – returns 404 for a non-existent UUID', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/users/00000000-0000-0000-0000-000000000000',
      });

      expect(res.statusCode).toBe(404);
    });

    it('400 – rejects a non-UUID id', async () => {
      const res = await app.inject({ method: 'GET', url: '/users/not-a-uuid' });

      expect(res.statusCode).toBe(400);
    });
  });

  // ─── PATCH /users/:id ─────────────────────────────────────────────────────

  describe('PATCH /users/:id', () => {
    it('200 – updates the user and persists the change', async () => {
      const created = await createUser();

      const res = await app.inject({
        method: 'PATCH',
        url: `/users/${created.id}`,
        payload: { name: 'Updated Name' },
      });

      expect(res.statusCode).toBe(200);
      expect(res.json().name).toBe('Updated Name');

      const inDb = await userRepo.findOne({ where: { id: created.id } });
      expect(inDb!.name).toBe('Updated Name');
    });

    it('404 – returns 404 for a non-existent UUID', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: '/users/00000000-0000-0000-0000-000000000000',
        payload: { name: 'Ghost' },
      });

      expect(res.statusCode).toBe(404);
    });
  });

  // ─── DELETE /users/:id ────────────────────────────────────────────────────

  describe('DELETE /users/:id', () => {
    it('204 – deletes the user and removes it from the DB', async () => {
      const created = await createUser();

      const res = await app.inject({
        method: 'DELETE',
        url: `/users/${created.id}`,
      });

      expect(res.statusCode).toBe(204);

      const inDb = await userRepo.findOne({ where: { id: created.id } });
      expect(inDb).toBeNull();
    });

    it('404 – returns 404 for a non-existent UUID', async () => {
      const res = await app.inject({
        method: 'DELETE',
        url: '/users/00000000-0000-0000-0000-000000000000',
      });

      expect(res.statusCode).toBe(404);
    });
  });
});
