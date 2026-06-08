import { Test, TestingModule } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { ProductsService } from './products.service';
import { Product } from '@exercise1/database';

const mockProduct: Product = {
  id: '223e4567-e89b-12d3-a456-426614174001',
  sku: 'PROD-001',
  name: 'Test Product',
  description: 'A test product',
  price: 29.99,
  stock: 100,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockRepository = () => ({
  findOne: jest.fn(),
  find: jest.fn(),
  create: jest.fn(),
  save: jest.fn(),
  remove: jest.fn(),
});

describe('ProductsService', () => {
  let service: ProductsService;
  let repo: jest.Mocked<Repository<Product>>;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        ProductsService,
        { provide: getRepositoryToken(Product), useFactory: mockRepository },
      ],
    }).compile();

    service = module.get(ProductsService);
    repo = module.get(getRepositoryToken(Product));
  });

  describe('create', () => {
    it('creates a new product when SKU is not taken', async () => {
      repo.findOne.mockResolvedValue(null);
      repo.create.mockReturnValue(mockProduct);
      repo.save.mockResolvedValue(mockProduct);

      const result = await service.create({
        sku: 'PROD-001',
        name: 'Test Product',
        price: 29.99,
      });

      expect(repo.findOne).toHaveBeenCalledWith({ where: { sku: 'PROD-001' } });
      expect(result).toEqual(mockProduct);
    });

    it('throws ConflictException when SKU already exists', async () => {
      repo.findOne.mockResolvedValue(mockProduct);

      await expect(
        service.create({ sku: 'PROD-001', name: 'Duplicate', price: 10 }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findAll', () => {
    it('returns all products ordered by createdAt DESC', async () => {
      repo.find.mockResolvedValue([mockProduct]);

      const result = await service.findAll();

      expect(repo.find).toHaveBeenCalledWith({ order: { createdAt: 'DESC' } });
      expect(result).toEqual([mockProduct]);
    });
  });

  describe('findOne', () => {
    it('returns a product by id', async () => {
      repo.findOne.mockResolvedValue(mockProduct);

      const result = await service.findOne(mockProduct.id);

      expect(result).toEqual(mockProduct);
    });

    it('throws NotFoundException when product does not exist', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(service.findOne(mockProduct.id)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('updates and returns the product', async () => {
      const updated = { ...mockProduct, name: 'Updated Product' };
      repo.findOne.mockResolvedValue(mockProduct);
      repo.save.mockResolvedValue(updated);

      const result = await service.update(mockProduct.id, { name: 'Updated Product' });

      expect(result.name).toBe('Updated Product');
    });
  });

  describe('remove', () => {
    it('removes the product', async () => {
      repo.findOne.mockResolvedValue(mockProduct);
      repo.remove.mockResolvedValue(mockProduct);

      await expect(service.remove(mockProduct.id)).resolves.toBeUndefined();
      expect(repo.remove).toHaveBeenCalledWith(mockProduct);
    });

    it('throws NotFoundException when product does not exist', async () => {
      repo.findOne.mockResolvedValue(null);

      await expect(service.remove(mockProduct.id)).rejects.toThrow(NotFoundException);
    });
  });
});
