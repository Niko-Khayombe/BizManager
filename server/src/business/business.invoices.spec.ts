import { describe, it, expect, beforeEach, vi } from 'vitest';
import {
  BadRequestException,
  ConflictException,
} from '@nestjs/common';
import {
  InvoiceStatus,
  PaymentMethod,
  Prisma,
  SaleStatus,
} from '@prisma/client';
import { BusinessService } from './business.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('BusinessService - Invoices and Payments', () => {
  const prisma = {
    $transaction: vi.fn(),
    invoice: {
      findFirst: vi.fn(),
      create: vi.fn(),
      update: vi.fn(),
    },
    payment: {
      aggregate: vi.fn(),
      create: vi.fn(),
      findMany: vi.fn(),
      count: vi.fn(),
    },
  };

  let service: BusinessService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new BusinessService(prisma as unknown as PrismaService);
  });

  const makeInvoiceTransaction = () => ({
    sale: {
      findFirst: vi.fn().mockResolvedValue({
        id: 'sale-123',
        businessId: 'business-123',
        customerId: 'customer-123',
        status: SaleStatus.COMPLETED,
        subtotal: new Prisma.Decimal(100),
        discount: new Prisma.Decimal(0),
        tax: new Prisma.Decimal(0),
        total: new Prisma.Decimal(100),
        items: [
          {
            productId: 'product-123',
            description: 'Test product',
            quantity: new Prisma.Decimal(2),
            unitPrice: new Prisma.Decimal(50),
            discount: new Prisma.Decimal(0),
            total: new Prisma.Decimal(100),
          },
        ],
      }),
    },
    invoice: {
      findFirst: vi.fn().mockResolvedValue(null),
      create: vi.fn().mockResolvedValue({
        id: 'invoice-123',
        invoiceNumber: 'INV-001',
        total: new Prisma.Decimal(100),
      }),
    },
  });

  const makePaymentTransaction = (
    status = InvoiceStatus.ISSUED,
    alreadyPaid = 0,
  ) => ({
    invoice: {
      findFirst: vi.fn().mockResolvedValue({
        id: 'invoice-123',
        businessId: 'business-123',
        status,
        total: new Prisma.Decimal(100),
        dueDate: null,
      }),
      update: vi.fn().mockResolvedValue({
        id: 'invoice-123',
        status: InvoiceStatus.PARTIALLY_PAID,
      }),
    },
    payment: {
      aggregate: vi.fn().mockResolvedValue({
        _sum: {
          amount: new Prisma.Decimal(alreadyPaid),
        },
      }),
      create: vi.fn().mockResolvedValue({
        id: 'payment-123',
        amount: new Prisma.Decimal(25),
        method: PaymentMethod.CASH,
      }),
    },
  });

  describe('createInvoice', () => {
    it('should create an invoice from a completed sale', async () => {
      const tx = makeInvoiceTransaction();
      prisma.$transaction.mockImplementation((callback) => callback(tx));

      const result = await service.createInvoice('business-123', {
        saleId: 'sale-123',
      });

      expect(tx.sale.findFirst).toHaveBeenCalledWith({
        where: {
          id: 'sale-123',
          businessId: 'business-123',
        },
        include: { items: true },
      });

      expect(tx.invoice.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          businessId: 'business-123',
          customerId: 'customer-123',
          saleId: 'sale-123',
          total: new Prisma.Decimal(100),
          items: {
            create: expect.arrayContaining([
              expect.objectContaining({
                productId: 'product-123',
                description: 'Test product',
              }),
            ]),
          },
        }),
        include: {
          customer: true,
          items: true,
          sale: true,
        },
      });

      expect(result.id).toBe('invoice-123');
    });

    it('should reject invoicing a sale that is not completed', async () => {
      const tx = makeInvoiceTransaction();
      tx.sale.findFirst.mockResolvedValue({
        id: 'sale-123',
        status: SaleStatus.DRAFT,
      });

      prisma.$transaction.mockImplementation((callback) => callback(tx));

      await expect(
        service.createInvoice('business-123', {
          saleId: 'sale-123',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(tx.invoice.create).not.toHaveBeenCalled();
    });

    it('should reject creating a duplicate invoice', async () => {
      const tx = makeInvoiceTransaction();
      tx.invoice.findFirst.mockResolvedValue({
        id: 'existing-invoice',
      });

      prisma.$transaction.mockImplementation((callback) => callback(tx));

      await expect(
        service.createInvoice('business-123', {
          saleId: 'sale-123',
        }),
      ).rejects.toThrow(ConflictException);

      expect(tx.invoice.create).not.toHaveBeenCalled();
    });
  });

  describe('createPayment', () => {
    it('should reject payments on draft invoices', async () => {
      const tx = makePaymentTransaction(InvoiceStatus.DRAFT);
      prisma.$transaction.mockImplementation((callback) => callback(tx));

      await expect(
        service.createPayment('business-123', 'invoice-123', {
          amount: 25,
          method: PaymentMethod.CASH,
        }),
      ).rejects.toThrow(BadRequestException);

      expect(tx.payment.create).not.toHaveBeenCalled();
    });

    it('should reject payments that exceed the outstanding balance', async () => {
      const tx = makePaymentTransaction(
        InvoiceStatus.ISSUED,
        90,
      );
      prisma.$transaction.mockImplementation((callback) => callback(tx));

      await expect(
        service.createPayment('business-123', 'invoice-123', {
          amount: 20,
          method: PaymentMethod.CASH,
        }),
      ).rejects.toThrow(BadRequestException);

      expect(tx.payment.create).not.toHaveBeenCalled();
    });

    it('should record a partial payment and update invoice status', async () => {
      const tx = makePaymentTransaction();
      prisma.$transaction.mockImplementation((callback) => callback(tx));

      const result = await service.createPayment(
        'business-123',
        'invoice-123',
        {
          amount: 25,
          method: PaymentMethod.CASH,
        },
      );

      expect(tx.payment.create).toHaveBeenCalledWith({
        data: expect.objectContaining({
          businessId: 'business-123',
          invoiceId: 'invoice-123',
          amount: new Prisma.Decimal(25),
          method: PaymentMethod.CASH,
        }),
      });

      expect(tx.invoice.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { status: InvoiceStatus.PARTIALLY_PAID },
        }),
      );

      expect(result.paidAmount.toString()).toBe('25');
      expect(result.outstandingBalance.toString()).toBe('75');
    });

    it('should mark an invoice as paid when the full balance is received', async () => {
      const tx = makePaymentTransaction();
      tx.payment.create.mockResolvedValue({
        id: 'payment-123',
        amount: new Prisma.Decimal(100),
      });

      prisma.$transaction.mockImplementation((callback) => callback(tx));

      const result = await service.createPayment(
        'business-123',
        'invoice-123',
        {
          amount: 100,
          method: PaymentMethod.MPESA,
          reference: 'MPESA-123',
        },
      );

      expect(tx.invoice.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { status: InvoiceStatus.PAID },
        }),
      );

      expect(result.paidAmount.toString()).toBe('100');
      expect(result.outstandingBalance.toString()).toBe('0');
    });

    it('should reject payments on cancelled invoices', async () => {
      const tx = makePaymentTransaction(InvoiceStatus.CANCELLED);
      prisma.$transaction.mockImplementation((callback) => callback(tx));

      await expect(
        service.createPayment('business-123', 'invoice-123', {
          amount: 25,
          method: PaymentMethod.CASH,
        }),
      ).rejects.toThrow(BadRequestException);

      expect(tx.payment.create).not.toHaveBeenCalled();
    });
  });

  describe('findPayments', () => {
    it('should include the full end date when a date-only filter is provided', async () => {
      prisma.payment.findMany.mockResolvedValue([]);
      prisma.payment.count.mockResolvedValue(0);
      prisma.payment.aggregate.mockResolvedValue({ _sum: { amount: null } });

      await service.findPayments('business-123', {
        endDate: '2026-11-29',
      });

      const expectedWhere = {
        businessId: 'business-123',
        paidAt: {
          lte: new Date('2026-11-29T23:59:59.999Z'),
        },
      };

      expect(prisma.payment.findMany).toHaveBeenCalledWith(
        expect.objectContaining({ where: expectedWhere }),
      );
      expect(prisma.payment.count).toHaveBeenCalledWith({
        where: expectedWhere,
      });
      expect(prisma.payment.aggregate).toHaveBeenCalledWith({
        where: expectedWhere,
        _sum: { amount: true },
      });
    });
  });

  describe('invoice lifecycle', () => {
    it('should issue a draft invoice', async () => {
      prisma.invoice.findFirst.mockResolvedValue({
        id: 'invoice-123',
        status: InvoiceStatus.DRAFT,
      });

      prisma.invoice.update.mockResolvedValue({
        id: 'invoice-123',
        status: InvoiceStatus.ISSUED,
      });

      const result = await service.issueInvoice(
        'business-123',
        'invoice-123',
      );

      expect(prisma.invoice.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: { status: InvoiceStatus.ISSUED },
        }),
      );
      expect(result.status).toBe(InvoiceStatus.ISSUED);
    });

    it('should reject issuing an invoice that is not a draft', async () => {
      prisma.invoice.findFirst.mockResolvedValue({
        id: 'invoice-123',
        status: InvoiceStatus.PAID,
      });

      await expect(
        service.issueInvoice('business-123', 'invoice-123'),
      ).rejects.toThrow(BadRequestException);

      expect(prisma.invoice.update).not.toHaveBeenCalled();
    });

    it('should cancel an unpaid draft invoice', async () => {
      prisma.invoice.findFirst.mockResolvedValue({
        id: 'invoice-123',
        status: InvoiceStatus.DRAFT,
        payments: [],
      });

      prisma.invoice.update.mockResolvedValue({
        id: 'invoice-123',
        status: InvoiceStatus.CANCELLED,
      });

      const result = await service.cancelInvoice(
        'business-123',
        'invoice-123',
      );

      expect(result.status).toBe(InvoiceStatus.CANCELLED);
    });

    it('should reject cancelling an invoice with payments', async () => {
      prisma.invoice.findFirst.mockResolvedValue({
        id: 'invoice-123',
        status: InvoiceStatus.ISSUED,
        payments: [{ id: 'payment-123' }],
      });

      await expect(
        service.cancelInvoice('business-123', 'invoice-123'),
      ).rejects.toThrow(BadRequestException);

      expect(prisma.invoice.update).not.toHaveBeenCalled();
    });

    it('should reject updating an invoice that is not a draft', async () => {
      prisma.invoice.findFirst.mockResolvedValue({
        id: 'invoice-123',
        status: InvoiceStatus.ISSUED,
      });

      await expect(
        service.updateInvoice('business-123', 'invoice-123', {
          notes: 'Updated notes',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(prisma.invoice.update).not.toHaveBeenCalled();
    });
  });
});
