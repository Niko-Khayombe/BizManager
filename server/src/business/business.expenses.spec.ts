
import { vi } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { PaymentMethod, Prisma } from '@prisma/client';
import { BusinessService } from './business.service.js';
import { PrismaService } from '../prisma/prisma.service.js';

describe('BusinessService - Expenses', () => {
  let service: BusinessService;

  const mockPrisma = {
    expenseCategory: {
      create: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
    },
    expense: {
      create: vi.fn(),
      findMany: vi.fn(),
      findFirst: vi.fn(),
      update: vi.fn(),
      delete: vi.fn(),
      aggregate: vi.fn(),
      groupBy: vi.fn(),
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

  describe('createExpenseCategory', () => {
    it('should create a category with normalized details', async () => {
      const category = { id: 'category-1', name: 'Transport' };
      mockPrisma.expenseCategory.create.mockResolvedValue(category);

      const result = await service.createExpenseCategory('business-1', {
        name: ' Transport ',
        description: ' Travel costs ',
      });

      expect(mockPrisma.expenseCategory.create).toHaveBeenCalledWith({
        data: {
          businessId: 'business-1',
          name: 'Transport',
          description: 'Travel costs',
        },
      });
      expect(result.category).toEqual(category);
    });

    it('should reject an empty category name', async () => {
      await expect(
        service.createExpenseCategory('business-1', { name: '   ' }),
      ).rejects.toThrow(BadRequestException);

      expect(mockPrisma.expenseCategory.create).not.toHaveBeenCalled();
    });
  });

  describe('findExpenseCategories', () => {
    it('should return categories belonging to the business', async () => {
      const categories = [{ id: 'category-1', name: 'Transport' }];
      mockPrisma.expenseCategory.findMany.mockResolvedValue(categories);

      const result = await service.findExpenseCategories('business-1');

      expect(mockPrisma.expenseCategory.findMany).toHaveBeenCalledWith({
        where: { businessId: 'business-1' },
        include: { _count: { select: { expenses: true } } },
        orderBy: { name: 'asc' },
      });
      expect(result).toEqual(categories);
    });
  });

  describe('findExpenseCategory', () => {
    it('should return a category belonging to the business', async () => {
      const category = { id: 'category-1', name: 'Transport' };
      mockPrisma.expenseCategory.findFirst.mockResolvedValue(category);

      const result = await service.findExpenseCategory(
        'business-1',
        'category-1',
      );

      expect(mockPrisma.expenseCategory.findFirst).toHaveBeenCalledWith({
        where: { id: 'category-1', businessId: 'business-1' },
        include: { _count: { select: { expenses: true } } },
      });
      expect(result).toEqual(category);
    });

    it('should reject a category outside the business', async () => {
      mockPrisma.expenseCategory.findFirst.mockResolvedValue(null);

      await expect(
        service.findExpenseCategory('business-1', 'other-category'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateExpenseCategory', () => {
    it('should update category details', async () => {
      mockPrisma.expenseCategory.findFirst.mockResolvedValue({
        id: 'category-1',
      });

      const category = { id: 'category-1', name: 'Travel' };
      mockPrisma.expenseCategory.update.mockResolvedValue(category);

      const result = await service.updateExpenseCategory(
        'business-1',
        'category-1',
        {
          name: ' Travel ',
          description: ' Updated description ',
        },
      );

      expect(mockPrisma.expenseCategory.update).toHaveBeenCalledWith({
        where: {
          businessId_id: {
            businessId: 'business-1',
            id: 'category-1',
          },
        },
        data: {
          name: 'Travel',
          description: 'Updated description',
        },
      });
      expect(result.category).toEqual(category);
    });

    it('should reject updating a category outside the business', async () => {
      mockPrisma.expenseCategory.findFirst.mockResolvedValue(null);

      await expect(
        service.updateExpenseCategory(
          'business-1',
          'other-category',
          { name: 'Travel' },
        ),
      ).rejects.toThrow(NotFoundException);

      expect(mockPrisma.expenseCategory.update).not.toHaveBeenCalled();
    });

    it('should reject an empty updated category name', async () => {
      mockPrisma.expenseCategory.findFirst.mockResolvedValue({
        id: 'category-1',
      });

      await expect(
        service.updateExpenseCategory(
          'business-1',
          'category-1',
          { name: '   ' },
        ),
      ).rejects.toThrow(BadRequestException);

      expect(mockPrisma.expenseCategory.update).not.toHaveBeenCalled();
    });
  });

  describe('deleteExpenseCategory', () => {
    it('should delete a category with no expenses', async () => {
      mockPrisma.expenseCategory.findFirst.mockResolvedValue({
        id: 'category-1',
        _count: { expenses: 0 },
      });
      mockPrisma.expenseCategory.delete.mockResolvedValue({});

      const result = await service.deleteExpenseCategory(
        'business-1',
        'category-1',
      );

      expect(mockPrisma.expenseCategory.delete).toHaveBeenCalledWith({
        where: {
          businessId_id: {
            businessId: 'business-1',
            id: 'category-1',
          },
        },
      });
      expect(result.message).toBe('Expense category deleted successfully.');
    });

    it('should prevent deleting a category that has expenses', async () => {
      mockPrisma.expenseCategory.findFirst.mockResolvedValue({
        id: 'category-1',
        _count: { expenses: 2 },
      });

      await expect(
        service.deleteExpenseCategory('business-1', 'category-1'),
      ).rejects.toThrow(ConflictException);

      expect(mockPrisma.expenseCategory.delete).not.toHaveBeenCalled();
    });

    it('should reject deleting a category outside the business', async () => {
      mockPrisma.expenseCategory.findFirst.mockResolvedValue(null);

      await expect(
        service.deleteExpenseCategory('business-1', 'other-category'),
      ).rejects.toThrow(NotFoundException);

      expect(mockPrisma.expenseCategory.delete).not.toHaveBeenCalled();
    });
  });

  describe('createExpense', () => {
    it('should create an expense with normalized details', async () => {
      mockPrisma.expenseCategory.findFirst.mockResolvedValue({
        id: 'category-1',
      });

      const expense = {
        id: 'expense-1',
        description: 'Office supplies',
        amount: new Prisma.Decimal(250.50),
      };
      mockPrisma.expense.create.mockResolvedValue(expense);

      const result = await service.createExpense('business-1', {
        categoryId: 'category-1',
        description: ' Office supplies ',
        amount: 250.5,
        method: PaymentMethod.CASH,
        reference: ' REF-123 ',
        payee: ' Supplier ',
        notes: ' Monthly purchase ',
      });

      expect(mockPrisma.expense.create).toHaveBeenCalledWith({
        data: {
          businessId: 'business-1',
          categoryId: 'category-1',
          description: 'Office supplies',
          amount: new Prisma.Decimal(250.5),
          method: PaymentMethod.CASH,
          reference: 'REF-123',
          payee: 'Supplier',
          expenseDate: expect.any(Date),
          notes: 'Monthly purchase',
        },
        include: { category: true },
      });
      expect(result.expense).toEqual(expense);
    });

    it('should reject a category outside the business', async () => {
      mockPrisma.expenseCategory.findFirst.mockResolvedValue(null);

      await expect(
        service.createExpense('business-1', {
          categoryId: 'other-category',
          description: 'Office supplies',
          amount: 100,
          method: PaymentMethod.CASH,
        }),
      ).rejects.toThrow(NotFoundException);

      expect(mockPrisma.expense.create).not.toHaveBeenCalled();
    });

    it('should reject an empty description', async () => {
      mockPrisma.expenseCategory.findFirst.mockResolvedValue({
        id: 'category-1',
      });

      await expect(
        service.createExpense('business-1', {
          categoryId: 'category-1',
          description: '   ',
          amount: 100,
          method: PaymentMethod.CASH,
        }),
      ).rejects.toThrow(BadRequestException);

      expect(mockPrisma.expense.create).not.toHaveBeenCalled();
    });
  });

  describe('findExpenses', () => {
    it('should return business expenses with filters', async () => {
      const expenses = [{ id: 'expense-1' }];
      mockPrisma.expense.findMany.mockResolvedValue(expenses);

      const result = await service.findExpenses('business-1', {
        categoryId: 'category-1',
        method: PaymentMethod.MPESA,
        fromDate: '2026-01-01',
        toDate: '2026-01-31',
      });

      expect(mockPrisma.expense.findMany).toHaveBeenCalledWith({
        where: {
          businessId: 'business-1',
          categoryId: 'category-1',
          method: PaymentMethod.MPESA,
          expenseDate: {
            gte: new Date('2026-01-01'),
            lte: new Date('2026-01-31'),
          },
        },
        include: { category: true },
        orderBy: { expenseDate: 'desc' },
      });
      expect(result).toEqual(expenses);
    });

    it('should return all expenses for a business when no filters are supplied', async () => {
      mockPrisma.expense.findMany.mockResolvedValue([]);

      await service.findExpenses('business-1');

      expect(mockPrisma.expense.findMany).toHaveBeenCalledWith({
        where: { businessId: 'business-1' },
        include: { category: true },
        orderBy: { expenseDate: 'desc' },
      });
    });
  });

  describe('findExpense', () => {
    it('should return an expense belonging to the business', async () => {
      const expense = { id: 'expense-1' };
      mockPrisma.expense.findFirst.mockResolvedValue(expense);

      const result = await service.findExpense('business-1', 'expense-1');

      expect(mockPrisma.expense.findFirst).toHaveBeenCalledWith({
        where: { id: 'expense-1', businessId: 'business-1' },
        include: { category: true },
      });
      expect(result).toEqual(expense);
    });

    it('should reject an expense outside the business', async () => {
      mockPrisma.expense.findFirst.mockResolvedValue(null);

      await expect(
        service.findExpense('business-1', 'other-expense'),
      ).rejects.toThrow(NotFoundException);
    });
  });

  describe('updateExpense', () => {
    it('should update expense details', async () => {
      mockPrisma.expense.findFirst.mockResolvedValue({
        id: 'expense-1',
      });

      const expense = { id: 'expense-1', description: 'Updated expense' };
      mockPrisma.expense.update.mockResolvedValue(expense);

      const result = await service.updateExpense(
        'business-1',
        'expense-1',
        {
          description: ' Updated expense ',
          amount: 350,
          method: PaymentMethod.MPESA,
          reference: ' NEW-REF ',
        },
      );

      expect(mockPrisma.expense.update).toHaveBeenCalledWith({
        where: {
          businessId_id: {
            businessId: 'business-1',
            id: 'expense-1',
          },
        },
        data: {
          description: 'Updated expense',
          amount: new Prisma.Decimal(350),
          method: PaymentMethod.MPESA,
          reference: 'NEW-REF',
        },
        include: { category: true },
      });
      expect(result.expense).toEqual(expense);
    });

    it('should reject updating an expense outside the business', async () => {
      mockPrisma.expense.findFirst.mockResolvedValue(null);

      await expect(
        service.updateExpense('business-1', 'other-expense', {
          description: 'Updated',
        }),
      ).rejects.toThrow(NotFoundException);

      expect(mockPrisma.expense.update).not.toHaveBeenCalled();
    });

    it('should reject a category outside the business when updating', async () => {
      mockPrisma.expense.findFirst.mockResolvedValue({
        id: 'expense-1',
      });
      mockPrisma.expenseCategory.findFirst.mockResolvedValue(null);

      await expect(
        service.updateExpense('business-1', 'expense-1', {
          categoryId: 'other-category',
        }),
      ).rejects.toThrow(NotFoundException);

      expect(mockPrisma.expense.update).not.toHaveBeenCalled();
    });

    it('should reject an empty updated description', async () => {
      mockPrisma.expense.findFirst.mockResolvedValue({
        id: 'expense-1',
      });

      await expect(
        service.updateExpense('business-1', 'expense-1', {
          description: '   ',
        }),
      ).rejects.toThrow(BadRequestException);

      expect(mockPrisma.expense.update).not.toHaveBeenCalled();
    });
  });

  describe('deleteExpense', () => {
    it('should delete an expense belonging to the business', async () => {
      mockPrisma.expense.findFirst.mockResolvedValue({
        id: 'expense-1',
      });
      mockPrisma.expense.delete.mockResolvedValue({});

      const result = await service.deleteExpense('business-1', 'expense-1');

      expect(mockPrisma.expense.delete).toHaveBeenCalledWith({
        where: {
          businessId_id: {
            businessId: 'business-1',
            id: 'expense-1',
          },
        },
      });
      expect(result.message).toBe('Expense deleted successfully.');
    });

    it('should reject deleting an expense outside the business', async () => {
      mockPrisma.expense.findFirst.mockResolvedValue(null);

      await expect(
        service.deleteExpense('business-1', 'other-expense'),
      ).rejects.toThrow(NotFoundException);

      expect(mockPrisma.expense.delete).not.toHaveBeenCalled();
    });
  });

  describe('getExpenseSummary', () => {
    it('should return totals and category breakdown for a business', async () => {
      const total = new Prisma.Decimal(500);
      const categoryTotal = new Prisma.Decimal(500);

      mockPrisma.expense.aggregate.mockResolvedValue({
        _sum: { amount: total },
        _count: { id: 2 },
      });
      mockPrisma.expense.groupBy.mockResolvedValue([
        {
          categoryId: 'category-1',
          _sum: { amount: categoryTotal },
          _count: { id: 2 },
        },
      ]);
      mockPrisma.expenseCategory.findMany.mockResolvedValue([
        { id: 'category-1', name: 'Transport' },
      ]);

      const result = await service.getExpenseSummary('business-1');

      expect(mockPrisma.expense.aggregate).toHaveBeenCalledWith({
        where: { businessId: 'business-1' },
        _sum: { amount: true },
        _count: { id: true },
      });
      expect(mockPrisma.expense.groupBy).toHaveBeenCalledWith({
        by: ['categoryId'],
        where: { businessId: 'business-1' },
        _sum: { amount: true },
        _count: { id: true },
      });
      expect(mockPrisma.expenseCategory.findMany).toHaveBeenCalledWith({
        where: {
          businessId: 'business-1',
          id: { in: ['category-1'] },
        },
        select: { id: true, name: true },
      });

      expect(result).toEqual({
        totalAmount: total,
        expenseCount: 2,
        byCategory: [
          {
            category: { id: 'category-1', name: 'Transport' },
            totalAmount: categoryTotal,
            expenseCount: 2,
          },
        ],
      });
    });

    it('should apply date filters to the summary', async () => {
      mockPrisma.expense.aggregate.mockResolvedValue({
        _sum: { amount: null },
        _count: { id: 0 },
      });
      mockPrisma.expense.groupBy.mockResolvedValue([]);
      mockPrisma.expenseCategory.findMany.mockResolvedValue([]);

      await service.getExpenseSummary(
        'business-1',
        '2026-01-01',
        '2026-01-31',
      );

      const expectedWhere = {
        businessId: 'business-1',
        expenseDate: {
          gte: new Date('2026-01-01'),
          lte: new Date('2026-01-31T23:59:59.999Z'),
        },
      };

      expect(mockPrisma.expense.aggregate).toHaveBeenCalledWith(
        expect.objectContaining({ where: expectedWhere }),
      );
      expect(mockPrisma.expense.groupBy).toHaveBeenCalledWith(
        expect.objectContaining({ where: expectedWhere }),
      );
    });

    it('should return zero totals when there are no expenses', async () => {
      mockPrisma.expense.aggregate.mockResolvedValue({
        _sum: { amount: null },
        _count: { id: 0 },
      });
      mockPrisma.expense.groupBy.mockResolvedValue([]);
      mockPrisma.expenseCategory.findMany.mockResolvedValue([]);

      const result = await service.getExpenseSummary('business-1');

      expect(result.totalAmount).toEqual(new Prisma.Decimal(0));
      expect(result.expenseCount).toBe(0);
      expect(result.byCategory).toEqual([]);
    });
  });
});
