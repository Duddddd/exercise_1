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
import { ProductsModule } from '../src/app/products/products.module';
import { Product } from '@exercise1/database';
import { createTestDbConfig } from '@exercise1/test-utils';

describe('Products API (e2e)', () => {
  let app: NestFastifyApplication;
  let productRepo: Repository<Product>;

  beforeAll(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [TypeOrmModule.forRoot(createTestDbConfig([Product])), ProductsModule],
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

    productRepo = moduleFixture.get<Repository<Product>>(
      getRepositoryToken(Product),
    );
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await productRepo.clear();
  });

  // ─── helpers ──────────────────────────────────────────────────────────────

  async function createProduct(
    data: { sku: string; name: string; price: number } = {
      sku: 'PROD-001',
      name: 'Test Product',
      price: 29.99,
    },
  ): Promise<Product> {
    const res = await app.inject({
      method: 'POST',
      url: '/products',
      payload: data,
    });
    return res.json() as Product;
  }

  // ─── GET /products/health ─────────────────────────────────────────────────

  describe('GET /products/health', () => {
    it('200 – returns health status with postgresql connectivity', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/products/health',
      });

      expect(res.statusCode).toBe(200);
      const body = res.json();
      expect(body).toEqual({
        status: 'ok',
        service: 'products',
        dependencies: {
          postgresql: 'connected',
        },
      });
    });
  });

  // ─── POST /products ───────────────────────────────────────────────────────

  describe('POST /products', () => {
    it('201 – creates a product and persists it to the DB', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/products',
        payload: { sku: 'NEW-001', name: 'New Product', price: 49.99 },
      });

      expect(res.statusCode).toBe(201);
      const body = res.json();
      expect(body.id).toBeDefined();
      expect(body.sku).toBe('NEW-001');
      expect(body.name).toBe('New Product');

      const inDb = await productRepo.findOne({ where: { sku: 'NEW-001' } });
      expect(inDb).not.toBeNull();
      expect(inDb!.id).toBe(body.id);
    });

    it('409 – rejects a duplicate SKU', async () => {
      await createProduct({ sku: 'DUP-001', name: 'First', price: 10 });

      const res = await app.inject({
        method: 'POST',
        url: '/products',
        payload: { sku: 'DUP-001', name: 'Second', price: 20 },
      });

      expect(res.statusCode).toBe(409);
      expect(await productRepo.count()).toBe(1);
    });

    it('400 – rejects a missing price', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/products',
        payload: { sku: 'NO-PRICE', name: 'No Price Product' },
      });

      expect(res.statusCode).toBe(400);
    });

    it('400 – rejects a missing SKU', async () => {
      const res = await app.inject({
        method: 'POST',
        url: '/products',
        payload: { name: 'No SKU', price: 10 },
      });

      expect(res.statusCode).toBe(400);
    });
  });

  // ─── GET /products ────────────────────────────────────────────────────────

  describe('GET /products', () => {
    it('200 – returns an empty array when no products exist', async () => {
      const res = await app.inject({ method: 'GET', url: '/products' });

      expect(res.statusCode).toBe(200);
      expect(res.json()).toEqual([]);
    });

    it('200 – returns all products ordered by createdAt DESC', async () => {
      await createProduct({ sku: 'A-001', name: 'A', price: 10 });
      await createProduct({ sku: 'B-002', name: 'B', price: 20 });

      const res = await app.inject({ method: 'GET', url: '/products' });

      expect(res.statusCode).toBe(200);
      const body = res.json() as Product[];
      expect(body).toHaveLength(2);
      expect(new Date(body[0].createdAt).getTime()).toBeGreaterThanOrEqual(
        new Date(body[1].createdAt).getTime(),
      );
    });
  });

  // ─── GET /products/:id ────────────────────────────────────────────────────

  describe('GET /products/:id', () => {
    it('200 – returns the correct product', async () => {
      const created = await createProduct();

      const res = await app.inject({
        method: 'GET',
        url: `/products/${created.id}`,
      });

      expect(res.statusCode).toBe(200);
      expect(res.json().id).toBe(created.id);
      expect(res.json().sku).toBe(created.sku);
    });

    it('404 – returns 404 for a non-existent UUID', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/products/00000000-0000-0000-0000-000000000000',
      });

      expect(res.statusCode).toBe(404);
    });

    it('400 – rejects a non-UUID id', async () => {
      const res = await app.inject({
        method: 'GET',
        url: '/products/not-a-uuid',
      });

      expect(res.statusCode).toBe(400);
    });
  });

  // ─── PATCH /products/:id ──────────────────────────────────────────────────

  describe('PATCH /products/:id', () => {
    it('200 – updates the product and persists the change', async () => {
      const created = await createProduct();

      const res = await app.inject({
        method: 'PATCH',
        url: `/products/${created.id}`,
        payload: { name: 'Updated Product', price: 99.99 },
      });

      expect(res.statusCode).toBe(200);
      expect(res.json().name).toBe('Updated Product');

      const inDb = await productRepo.findOne({ where: { id: created.id } });
      expect(inDb!.name).toBe('Updated Product');
    });

    it('404 – returns 404 for a non-existent UUID', async () => {
      const res = await app.inject({
        method: 'PATCH',
        url: '/products/00000000-0000-0000-0000-000000000000',
        payload: { name: 'Ghost' },
      });

      expect(res.statusCode).toBe(404);
    });
  });

  // ─── DELETE /products/:id ─────────────────────────────────────────────────

  describe('DELETE /products/:id', () => {
    it('204 – deletes the product and removes it from the DB', async () => {
      const created = await createProduct();

      const res = await app.inject({
        method: 'DELETE',
        url: `/products/${created.id}`,
      });

      expect(res.statusCode).toBe(204);

      const inDb = await productRepo.findOne({ where: { id: created.id } });
      expect(inDb).toBeNull();
    });

    it('404 – returns 404 for a non-existent UUID', async () => {
      const res = await app.inject({
        method: 'DELETE',
        url: '/products/00000000-0000-0000-0000-000000000000',
      });

      expect(res.statusCode).toBe(404);
    });
  });
});
