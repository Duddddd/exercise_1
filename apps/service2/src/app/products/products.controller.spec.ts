import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { ProductsController } from './products.controller';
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

const mockProductsService = {
  create: jest.fn(),
  findAll: jest.fn(),
  findOne: jest.fn(),
  update: jest.fn(),
  remove: jest.fn(),
};

describe('ProductsController', () => {
  let controller: ProductsController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [ProductsController],
      providers: [{ provide: ProductsService, useValue: mockProductsService }],
    }).compile();

    controller = module.get(ProductsController);
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('delegates to ProductsService.create and returns the result', async () => {
      mockProductsService.create.mockResolvedValue(mockProduct);

      const result = await controller.create({
        sku: 'PROD-001',
        name: 'Test Product',
        price: 29.99,
      });

      expect(mockProductsService.create).toHaveBeenCalled();
      expect(result).toEqual(mockProduct);
    });

    it('propagates ConflictException from service', async () => {
      mockProductsService.create.mockRejectedValue(new ConflictException());

      await expect(
        controller.create({ sku: 'PROD-001', name: 'Dup', price: 10 }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findAll', () => {
    it('returns the array from service', async () => {
      mockProductsService.findAll.mockResolvedValue([mockProduct]);

      const result = await controller.findAll();

      expect(result).toEqual([mockProduct]);
    });
  });

  describe('findOne', () => {
    it('returns the product', async () => {
      mockProductsService.findOne.mockResolvedValue(mockProduct);

      const result = await controller.findOne(mockProduct.id);

      expect(result).toEqual(mockProduct);
    });

    it('propagates NotFoundException', async () => {
      mockProductsService.findOne.mockRejectedValue(new NotFoundException());

      await expect(controller.findOne(mockProduct.id)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('delegates patch to service and returns updated product', async () => {
      const updated = { ...mockProduct, name: 'New Name' };
      mockProductsService.update.mockResolvedValue(updated);

      const result = await controller.update(mockProduct.id, { name: 'New Name' });

      expect(result.name).toBe('New Name');
    });
  });

  describe('remove', () => {
    it('calls service.remove and returns undefined', async () => {
      mockProductsService.remove.mockResolvedValue(undefined);

      const result = await controller.remove(mockProduct.id);

      expect(mockProductsService.remove).toHaveBeenCalledWith(mockProduct.id);
      expect(result).toBeUndefined();
    });
  });
});
