
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { BadRequestException } from '@nestjs/common';
import { BusinessService } from './business.service.js';
import { PrismaService } from '../prisma/prisma.service.js';
import { SaleStatus, QuoteStatus, StockMovementType } from '@prisma/client';

describe('BusinessService - Sales', () => {
  const prisma = {
    $transaction: vi.fn(),
    sale: {
      findFirst: vi.fn(),
      update: vi.fn(),
    },
  };

  let service: BusinessService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new BusinessService(prisma as unknown as PrismaService);
  });

  const makeTransaction = (stockCount = 1) => ({
    sale: {
      findFirst: vi.fn().mockResolvedValue({
        id: 'sale-123',
        businessId: 'business-123',
        saleNumber: 'SL-001',
        quoteId: 'quote-123',
        status: SaleStatus.DRAFT,
        items: [
          {
            productId: 'product-123',
            locationId: 'location-123',
            quantity: 2,
          },
        ],
      }),
      update: vi.fn().mockResolvedValue({
        id: 'sale-123',
        status: SaleStatus.COMPLETED,
      }),
    },
    productStock: {
      updateMany: vi.fn().mockResolvedValue({ count: stockCount }),
    },
    stockMovement: {
      create: vi.fn().mockResolvedValue({ id: 'movement-123' }),
    },
    quote: {
      update: vi.fn().mockResolvedValue({
        id: 'quote-123',
        status: QuoteStatus.CONVERTED,
      }),
    },
  });

  it('should complete a sale, deduct stock and convert its quotation', async () => {
    const tx = makeTransaction();

    prisma.$transaction.mockImplementation((callback) => callback(tx));

    const result = await service.completeSale(
      'business-123',
      'sale-123',
    );

    expect(tx.productStock.updateMany).toHaveBeenCalledWith({
      where: {
        businessId: 'business-123',
        productId: 'product-123',
        locationId: 'location-123',
        quantity: { gte: 2 },
      },
      data: {
        quantity: { decrement: 2 },
      },
    });

    expect(tx.stockMovement.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        businessId: 'business-123',
        productId: 'product-123',
        fromLocationId: 'location-123',
        type: StockMovementType.ISSUE,
        reference: 'SL-001',
      }),
    });

    expect(tx.quote.update).toHaveBeenCalledWith({
      where: {
        businessId_id: {
          businessId: 'business-123',
          id: 'quote-123',
        },
      },
      data: { status: QuoteStatus.CONVERTED },
    });

    expect(result.sale.status).toBe(SaleStatus.COMPLETED);
  });

  it('should reject completion when stock is insufficient', async () => {
    const tx = makeTransaction(0);

    prisma.$transaction.mockImplementation((callback) => callback(tx));

    await expect(
      service.completeSale('business-123', 'sale-123'),
    ).rejects.toThrow(BadRequestException);

    expect(tx.stockMovement.create).not.toHaveBeenCalled();
    expect(tx.sale.update).not.toHaveBeenCalled();
    expect(tx.quote.update).not.toHaveBeenCalled();
  });

  it('should reject cancellation of a completed sale', async () => {
    prisma.sale.findFirst.mockResolvedValue({
      id: 'sale-123',
      businessId: 'business-123',
      status: SaleStatus.COMPLETED,
    });

    await expect(
      service.cancelSale('business-123', 'sale-123'),
    ).rejects.toThrow(BadRequestException);

    expect(prisma.sale.update).not.toHaveBeenCalled();
  });
});
