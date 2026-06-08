import { Test, TestingModule } from '@nestjs/testing';
import { ConflictException, NotFoundException } from '@nestjs/common';
import { UsersController } from './users.controller';
import { UsersService } from './users.service';
import { User } from '@exercise1/database';

const mockUser: User = {
  id: '123e4567-e89b-12d3-a456-426614174000',
  email: 'test@example.com',
  name: 'Test User',
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockUsersService = {
  create: jest.fn(),
  findAll: jest.fn(),
  findOne: jest.fn(),
  update: jest.fn(),
  remove: jest.fn(),
};

describe('UsersController', () => {
  let controller: UsersController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [UsersController],
      providers: [{ provide: UsersService, useValue: mockUsersService }],
    }).compile();

    controller = module.get(UsersController);
    jest.clearAllMocks();
  });

  describe('create', () => {
    it('delegates to UsersService.create and returns the result', async () => {
      mockUsersService.create.mockResolvedValue(mockUser);

      const result = await controller.create({ email: 'test@example.com', name: 'Test User' });

      expect(mockUsersService.create).toHaveBeenCalledWith({ email: 'test@example.com', name: 'Test User' });
      expect(result).toEqual(mockUser);
    });

    it('propagates ConflictException from service', async () => {
      mockUsersService.create.mockRejectedValue(new ConflictException());

      await expect(
        controller.create({ email: 'dup@example.com', name: 'Dup' }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('findAll', () => {
    it('returns the array from service', async () => {
      mockUsersService.findAll.mockResolvedValue([mockUser]);

      const result = await controller.findAll();

      expect(result).toEqual([mockUser]);
    });
  });

  describe('findOne', () => {
    it('returns the user', async () => {
      mockUsersService.findOne.mockResolvedValue(mockUser);

      const result = await controller.findOne(mockUser.id);

      expect(result).toEqual(mockUser);
    });

    it('propagates NotFoundException', async () => {
      mockUsersService.findOne.mockRejectedValue(new NotFoundException());

      await expect(controller.findOne(mockUser.id)).rejects.toThrow(NotFoundException);
    });
  });

  describe('update', () => {
    it('delegates patch to service and returns updated user', async () => {
      const updated = { ...mockUser, name: 'New Name' };
      mockUsersService.update.mockResolvedValue(updated);

      const result = await controller.update(mockUser.id, { name: 'New Name' });

      expect(mockUsersService.update).toHaveBeenCalledWith(mockUser.id, { name: 'New Name' });
      expect(result.name).toBe('New Name');
    });
  });

  describe('remove', () => {
    it('calls service.remove and returns undefined', async () => {
      mockUsersService.remove.mockResolvedValue(undefined);

      const result = await controller.remove(mockUser.id);

      expect(mockUsersService.remove).toHaveBeenCalledWith(mockUser.id);
      expect(result).toBeUndefined();
    });
  });
});
