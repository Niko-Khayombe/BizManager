
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { ServiceUnavailableException } from '@nestjs/common';
import OpenAI from 'openai';
import { AiService } from './ai.service.js';
import { BusinessService } from '../business/business.service.js';

const { mockCreate } = vi.hoisted(() => ({
  mockCreate: vi.fn(),
}));

vi.mock('openai', () => {
  class MockAPIError extends Error {}

  return {
    default: Object.assign(
      vi.fn().mockImplementation(function (this: any) {
        this.responses = {
          create: mockCreate,
        };
      }),
      {
        APIError: MockAPIError,
      },
    ),
  };
});

describe('AiService', () => {
  let service: AiService;

  const mockConfigService = {
    get: vi.fn(),
  };

  const mockBusinessService = {
    findOne: vi.fn(),
    getFinancialSummary: vi.fn(),
    getExpenseSummary: vi.fn(),
    findLowStockProducts: vi.fn(),
  };

  beforeEach(async () => {
    vi.clearAllMocks();

    mockConfigService.get.mockImplementation((key: string) => {
      if (key === 'OPENROUTER_API_KEY') return 'test-api-key';
      if (key === 'OPENROUTER_MODEL') return 'test-model';
      return undefined;
    });

    mockBusinessService.findOne.mockResolvedValue({
      id: 'business-1',
      name: 'Test Store',
      currency: 'KES',
    });

    mockBusinessService.getFinancialSummary.mockResolvedValue({
      sales: { revenue: 50000, completedCount: 10 },
      payments: { collected: 45000, paymentCount: 8 },
      expenses: { total: 20000, expenseCount: 5 },
      estimatedOperatingProfit: 30000,
      invoices: { outstandingBalance: 5000, outstandingCount: 2 },
      purchases: { receivedTotal: 10000, pendingTotal: 2000 },
    });

    mockBusinessService.getExpenseSummary.mockResolvedValue({
      byCategory: [
        {
          category: { name: 'Transport' },
          totalAmount: 3000,
          expenseCount: 2,
        },
      ],
    });

    mockBusinessService.findLowStockProducts.mockResolvedValue({
      total: 1,
      products: [
        {
          name: 'Test Product',
          sku: 'SKU-001',
          totalQuantity: 2,
          minimumStock: 5,
        },
      ],
    });

    mockCreate.mockResolvedValue({
      output_text: 'Your revenue is KES 50,000.',
    });

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AiService,
        { provide: ConfigService, useValue: mockConfigService },
        { provide: BusinessService, useValue: mockBusinessService },
      ],
    }).compile();

    service = module.get<AiService>(AiService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('should reject requests when the OpenRouter API key is missing', async () => {
    mockConfigService.get.mockReturnValue(undefined);

    await expect(
      service.chat('business-1', 'How is my business doing?'),
    ).rejects.toThrow(ServiceUnavailableException);

    expect(mockBusinessService.findOne).not.toHaveBeenCalled();
    expect(mockCreate).not.toHaveBeenCalled();
  });

  it('should send business summary data to OpenRouter and return its answer', async () => {
    const result = await service.chat(
      'business-1',
      'How is my business doing?',
    );

    expect(mockBusinessService.findOne).toHaveBeenCalledWith('business-1');

    expect(mockBusinessService.getFinancialSummary).toHaveBeenCalledWith(
      'business-1',
      expect.objectContaining({
        fromDate: expect.any(String),
        toDate: expect.any(String),
      }),
    );

    expect(mockBusinessService.getExpenseSummary).toHaveBeenCalledWith(
      'business-1',
      expect.any(String),
      expect.any(String),
    );

    expect(mockBusinessService.findLowStockProducts).toHaveBeenCalledWith(
      'business-1',
    );

    expect(OpenAI).toHaveBeenCalledWith({
      apiKey: 'test-api-key',
      baseURL: 'https://openrouter.ai/api/v1',
      defaultHeaders: {
        'HTTP-Referer': 'https://bizmanager-frontend-d3mm.onrender.com',
        'X-Title': 'BizManager',
      },
    });

    const request = mockCreate.mock.calls[0][0];

    expect(request.model).toBe('test-model');
    expect(request.instructions).toContain('read-only');
    expect(request.input).toContain('Test Store');
    expect(request.input).toContain('50000');
    expect(request.input).toContain('Test Product');
    expect(request.input).toContain('How is my business doing?');

    expect(result.answer).toBe('Your revenue is KES 50,000.');
    expect(result.currency).toBe('KES');
    expect(result.period.from).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(result.period.to).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('should return a controlled error when OpenRouter fails', async () => {
    mockCreate.mockRejectedValue(new Error('OpenRouter request failed'));

    await expect(
      service.chat('business-1', 'Summarize my business'),
    ).rejects.toThrow(ServiceUnavailableException);
  });
});
