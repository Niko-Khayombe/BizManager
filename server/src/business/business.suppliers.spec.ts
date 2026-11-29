import { vi } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import {
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { BusinessService } from './business.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('BusinessService - Suppliers', () => {
  let service: BusinessService;

  const mockPrisma = {
    supplier: {
      create: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BusinessService,
        {
          provide: PrismaService,
          useValue: mockPrisma,
        },
      ],
    }).compile();

    service = module.get<BusinessService>(BusinessService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  describe('createSupplier', () => {
    it('should create a supplier with normalized details', async () => {
      const supplier = {
        id: 'supplier-123',
        businessId: 'business-123',
        name: 'Acme Supplies',
        email: 'sales@acme.com',
      };

      mockPrisma.supplier.create.mockResolvedValue(supplier);

      const result = await service.createSupplier('business-123', {
        name: '  Acme Supplies  ',
        email: ' SALES@ACME.COM ',
        phone: ' 0712345678 ',
      });

      expect(mockPrisma.supplier.create).toHaveBeenCalledWith({
        data: {
          businessId: 'business-123',
          name: 'Acme Supplies',
          email: 'sales@acme.com',
          phone: '0712345678',
          address: null,
          taxPin: null,
          notes: null,
        },
      });

      expect(result.supplier).toEqual(supplier);
      expect(result.message).toBe('Supplier created successfully.');
    });

    it('should reject an empty supplier name', async () => {
      await expect(
        service.createSupplier('business-123', {
          name: '   ',
        }),
      ).rejects.toThrow('Supplier name cannot be empty.');

      expect(mockPrisma.supplier.create).not.toHaveBeenCalled();
    });
  });

  describe('findSuppliers', () => {
    it('should return suppliers belonging to the business', async () => {
      const suppliers = [{ id: 'supplier-123', name: 'Acme Supplies' }];
      mockPrisma.supplier.findMany.mockResolvedValue(suppliers);

      const result = await service.findSuppliers('business-123');

      expect(mockPrisma.supplier.findMany).toHaveBeenCalledWith({
        where: { businessId: 'business-123' },
        orderBy: { createdAt: 'desc' },
      });
      expect(result).toEqual(suppliers);
    });
  });

  describe('findSupplier', () => {
    it('should return a supplier belonging to the business', async () => {
      const supplier = { id: 'supplier-123', name: 'Acme Supplies' };
      mockPrisma.supplier.findFirst.mockResolvedValue(supplier);

      const result = await service.findSupplier(
        'business-123',
        'supplier-123',
      );

      expect(mockPrisma.supplier.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'supplier-123',
          businessId: 'business-123',
        },
      });
      expect(result).toEqual(supplier);
    });

    it('should reject a supplier outside the business', async () => {
      mockPrisma.supplier.findFirst.mockResolvedValue(null);

      await expect(
        service.findSupplier('business-123', 'other-supplier'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateSupplier', () => {
    it('should update supplier details', async () => {
      mockPrisma.supplier.findFirst.mockResolvedValue({
        id: 'supplier-123',
      });

      const supplier = {
        id: 'supplier-123',
        name: 'Updated Supplies',
      };
      mockPrisma.supplier.update.mockResolvedValue(supplier);

      const result = await service.updateSupplier(
        'business-123',
        'supplier-123',
        {
          name: ' Updated Supplies ',
          email: ' NEW@EXAMPLE.COM ',
          isActive: false,
        },
      );

      expect(mockPrisma.supplier.update).toHaveBeenCalledWith({
        where: {
          businessId_id: {
            businessId: 'business-123',
            id: 'supplier-123',
          },
        },
        data: {
          name: 'Updated Supplies',
          email: 'new@example.com',
          isActive: false,
        },
      });

      expect(result.supplier).toEqual(supplier);
      expect(result.message).toBe('Supplier updated successfully.');
    });

    it('should reject updating a supplier outside the business', async () => {
      mockPrisma.supplier.findFirst.mockResolvedValue(null);

      await expect(
        service.updateSupplier(
          'business-123',
          'other-supplier',
          { name: 'Updated Supplies' },
        ),
      ).rejects.toThrow(NotFoundException);

      expect(mockPrisma.supplier.update).not.toHaveBeenCalled();
    });
  });

  describe('deleteSupplier', () => {
    it('should delete a supplier with no purchase orders', async () => {
      mockPrisma.supplier.findFirst.mockResolvedValue({
        id: 'supplier-123',
        _count: { purchaseOrders: 0 },
      });
      mockPrisma.supplier.delete.mockResolvedValue({});

      const result = await service.deleteSupplier(
        'business-123',
        'supplier-123',
      );

      expect(mockPrisma.supplier.delete).toHaveBeenCalledWith({
        where: {
          businessId_id: {
            businessId: 'business-123',
            id: 'supplier-123',
          },
        },
      });
      expect(result.message).toBe('Supplier deleted successfully.');
    });

    it('should prevent deleting a supplier with purchase orders', async () => {
      mockPrisma.supplier.findFirst.mockResolvedValue({
        id: 'supplier-123',
        _count: { purchaseOrders: 2 },
      });

      await expect(
        service.deleteSupplier('business-123', 'supplier-123'),
      ).rejects.toThrow(ConflictException);

      expect(mockPrisma.supplier.delete).not.toHaveBeenCalled();
    });

    it('should reject deleting a supplier outside the business', async () => {
      mockPrisma.supplier.findFirst.mockResolvedValue(null);

      await expect(
        service.deleteSupplier('business-123', 'other-supplier'),
      ).rejects.toThrow(NotFoundException);

      expect(mockPrisma.supplier.delete).not.toHaveBeenCalled();
    });
  });
});
