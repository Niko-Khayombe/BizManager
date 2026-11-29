import { Prisma } from '@prisma/client';
import { vi } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  NotFoundException,
} from '@nestjs/common';
import { BusinessService } from './business.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('BusinessService - Purchases', () => {
  let service: BusinessService;

  const tx = {
    supplier: {
      findFirst: vi.fn(),
    },
    product: {
      findMany: vi.fn(),
    },
    purchaseOrder: {
      create: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    purchaseOrderItem: {
      deleteMany: vi.fn(),
      createMany: vi.fn(),
      updateMany: vi.fn(),
      findMany: vi.fn(),
    },
    stockLocation: {
      findFirst: vi.fn(),
    },
    productStock: {
      upsert: vi.fn(),
    },
    stockMovement: {
      create: vi.fn(),
    },
  };

  const mockPrisma = {
    purchaseOrder: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
    },
    $transaction: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    mockPrisma.$transaction.mockImplementation(
      async (callback: (transaction: typeof tx) => unknown) =>
        callback(tx),
    );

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

  describe('createPurchaseOrder', () => {
    it('should create a purchase order with calculated totals', async () => {
      tx.supplier.findFirst.mockResolvedValue({ id: 'supplier-1' });
      tx.product.findMany.mockResolvedValue([
        { id: 'product-1', name: 'Laptop' },
      ]);

      const purchaseOrder = {
        id: 'po-1',
        orderNumber: 'PO-TEST',
        total: new Prisma.Decimal(200),
      };

      tx.purchaseOrder.create.mockResolvedValue(purchaseOrder);

      const result = await service.createPurchaseOrder(
        'business-1',
        {
          supplierId: 'supplier-1',
          items: [
            {
              productId: 'product-1',
              quantity: 2,
              unitCost: 100,
            },
          ],
        },
      );

      const createCall = tx.purchaseOrder.create.mock.calls[0][0];

      expect(createCall.data.business.connect.id).toBe('business-1');
      expect(createCall.data.supplier.connect.businessId_id).toEqual({
        businessId: 'business-1',
        id: 'supplier-1',
      });
      expect(createCall.data.items.create[0].product.connect.businessId_id).toEqual({
        businessId: 'business-1',
        id: 'product-1',
      });
      expect(createCall.data.subtotal.toString()).toBe('200');
      expect(createCall.data.total.toString()).toBe('200');
      expect(createCall.data.items.create).toHaveLength(1);
      expect(result.purchaseOrder).toEqual(purchaseOrder);
      expect(result.message).toBe(
        'Purchase order created successfully.',
      );
    });

    it('should reject an inactive or missing supplier', async () => {
      tx.supplier.findFirst.mockResolvedValue(null);

      await expect(
        service.createPurchaseOrder('business-1', {
          supplierId: 'supplier-1',
          items: [
            {
              productId: 'product-1',
              quantity: 2,
              unitCost: 100,
            },
          ],
        }),
      ).rejects.toThrow(NotFoundException);

      expect(tx.purchaseOrder.create).not.toHaveBeenCalled();
    });

    it('should reject duplicate products in an order', async () => {
      tx.supplier.findFirst.mockResolvedValue({ id: 'supplier-1' });

      await expect(
        service.createPurchaseOrder('business-1', {
          supplierId: 'supplier-1',
          items: [
            { productId: 'product-1', quantity: 1, unitCost: 100 },
            { productId: 'product-1', quantity: 2, unitCost: 100 },
          ],
        }),
      ).rejects.toThrow(BadRequestException);

      expect(tx.product.findMany).not.toHaveBeenCalled();
    });
  });

  describe('findPurchaseOrders', () => {
    it('should list purchase orders for the business', async () => {
      const orders = [{ id: 'po-1' }];
      mockPrisma.purchaseOrder.findMany.mockResolvedValue(orders);

      const result = await service.findPurchaseOrders('business-1');

      expect(mockPrisma.purchaseOrder.findMany).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { businessId: 'business-1' },
        }),
      );
      expect(result).toEqual(orders);
    });
  });

  describe('findPurchaseOrder', () => {
    it('should reject an order outside the business', async () => {
      mockPrisma.purchaseOrder.findFirst.mockResolvedValue(null);

      await expect(
        service.findPurchaseOrder('business-1', 'po-1'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('orderPurchaseOrder', () => {
    it('should mark a draft purchase order as ordered', async () => {
      mockPrisma.purchaseOrder.findFirst.mockResolvedValue({
        id: 'po-1',
        status: 'DRAFT',
      });
      mockPrisma.purchaseOrder.update.mockResolvedValue({
        id: 'po-1',
        status: 'ORDERED',
      });

      const result = await service.orderPurchaseOrder(
        'business-1',
        'po-1',
      );

      expect(mockPrisma.purchaseOrder.update).toHaveBeenCalledWith({
        where: {
          businessId_id: {
            businessId: 'business-1',
            id: 'po-1',
          },
        },
        data: { status: 'ORDERED' },
      });
      expect(result.purchaseOrder.status).toBe('ORDERED');
    });

    it('should reject ordering a non-draft purchase order', async () => {
      mockPrisma.purchaseOrder.findFirst.mockResolvedValue({
        id: 'po-1',
        status: 'ORDERED',
      });

      await expect(
        service.orderPurchaseOrder('business-1', 'po-1'),
      ).rejects.toThrow(BadRequestException);

      expect(mockPrisma.purchaseOrder.update).not.toHaveBeenCalled();
    });
  });

  describe('cancelPurchaseOrder', () => {
    it('should cancel an order with no received stock', async () => {
      mockPrisma.purchaseOrder.findFirst.mockResolvedValue({
        id: 'po-1',
        status: 'ORDERED',
        items: [
          { receivedQuantity: new Prisma.Decimal(0) },
        ],
      });
      mockPrisma.purchaseOrder.update.mockResolvedValue({
        id: 'po-1',
        status: 'CANCELLED',
      });

      const result = await service.cancelPurchaseOrder(
        'business-1',
        'po-1',
      );

      expect(mockPrisma.purchaseOrder.update).toHaveBeenCalledWith({
        where: {
          businessId_id: {
            businessId: 'business-1',
            id: 'po-1',
          },
        },
        data: { status: 'CANCELLED' },
      });
      expect(result.purchaseOrder.status).toBe('CANCELLED');
    });

    it('should reject cancellation after stock has been received', async () => {
      mockPrisma.purchaseOrder.findFirst.mockResolvedValue({
        id: 'po-1',
        status: 'PARTIALLY_RECEIVED',
        items: [
          { receivedQuantity: new Prisma.Decimal(2) },
        ],
      });

      await expect(
        service.cancelPurchaseOrder('business-1', 'po-1'),
      ).rejects.toThrow(BadRequestException);

      expect(mockPrisma.purchaseOrder.update).not.toHaveBeenCalled();
    });
  });

  describe('receivePurchaseOrder', () => {
    const purchaseOrder = {
      id: 'po-1',
      businessId: 'business-1',
      orderNumber: 'PO-001',
      status: 'ORDERED',
      items: [
        {
          id: 'item-1',
          businessId: 'business-1',
          purchaseOrderId: 'po-1',
          productId: 'product-1',
          quantity: new Prisma.Decimal(10),
          receivedQuantity: new Prisma.Decimal(0),
          product: {
            id: 'product-1',
            name: 'Laptop',
            isActive: true,
          },
        },
      ],
    };

    it('should receive stock and update the purchase order', async () => {
      tx.purchaseOrder.findFirst.mockResolvedValue(purchaseOrder);
      tx.stockLocation.findFirst.mockResolvedValue({
        id: 'location-1',
      });
      tx.purchaseOrderItem.updateMany.mockResolvedValue({ count: 1 });
      tx.productStock.upsert.mockResolvedValue({});
      tx.stockMovement.create.mockResolvedValue({});
      tx.purchaseOrderItem.findMany.mockResolvedValue([
        {
          quantity: new Prisma.Decimal(10),
          receivedQuantity: new Prisma.Decimal(5),
        },
      ]);
      tx.purchaseOrder.update.mockResolvedValue({
        id: 'po-1',
        status: 'PARTIALLY_RECEIVED',
      });

      const result = await service.receivePurchaseOrder(
        'business-1',
        'po-1',
        {
          locationId: 'location-1',
          items: [
            {
              purchaseOrderItemId: 'item-1',
              quantity: 5,
            },
          ],
        },
      );

      expect(tx.productStock.upsert).toHaveBeenCalled();
      expect(tx.stockMovement.create).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.objectContaining({
            type: 'RECEIPT',
            reference: 'PO-001',
          }),
        }),
      );
      expect(tx.purchaseOrder.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { status: 'PARTIALLY_RECEIVED' },
        }),
      );
      expect(result.status).toBe('PARTIALLY_RECEIVED');
    });

    it('should reject receiving more than the outstanding quantity', async () => {
      tx.purchaseOrder.findFirst.mockResolvedValue(purchaseOrder);
      tx.stockLocation.findFirst.mockResolvedValue({
        id: 'location-1',
      });

      await expect(
        service.receivePurchaseOrder(
          'business-1',
          'po-1',
          {
            locationId: 'location-1',
            items: [
              {
                purchaseOrderItemId: 'item-1',
                quantity: 11,
              },
            ],
          },
        ),
      ).rejects.toThrow(BadRequestException);

      expect(tx.purchaseOrderItem.updateMany).not.toHaveBeenCalled();
      expect(tx.productStock.upsert).not.toHaveBeenCalled();
    });

    it('should reject duplicate items in one receipt', async () => {
      tx.purchaseOrder.findFirst.mockResolvedValue(purchaseOrder);
      tx.stockLocation.findFirst.mockResolvedValue({
        id: 'location-1',
      });

      await expect(
        service.receivePurchaseOrder(
          'business-1',
          'po-1',
          {
            locationId: 'location-1',
            items: [
              { purchaseOrderItemId: 'item-1', quantity: 2 },
              { purchaseOrderItemId: 'item-1', quantity: 3 },
            ],
          },
        ),
      ).rejects.toThrow(BadRequestException);

      expect(tx.productStock.upsert).not.toHaveBeenCalled();
    });
  });
});
