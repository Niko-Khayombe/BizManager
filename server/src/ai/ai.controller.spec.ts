import { describe, expect, it, vi } from 'vitest';
import { AiController } from './ai.controller.js';
import { PERMISSIONS_KEY } from '../business/permissions/permissions.decorator.js';

describe('AiController', () => {
  const mockAiService = {
    chat: vi.fn(),
  };

  const controller = new AiController(mockAiService as any);

  it('should pass the business ID and question to the AI service', async () => {
    const expected = {
      answer: 'Your business is performing well.',
      currency: 'KES',
    };

    mockAiService.chat.mockResolvedValue(expected);

    const result = await controller.chat('business-1', {
      message: 'How is my business doing?',
    });

    expect(mockAiService.chat).toHaveBeenCalledWith(
      'business-1',
      'How is my business doing?',
    );
    expect(result).toEqual(expected);
  });

  it('should require the reports.read permission', () => {
    const requiredPermissions = Reflect.getMetadata(
      PERMISSIONS_KEY,
      AiController.prototype.chat,
    );

    expect(requiredPermissions).toEqual(['reports.read']);
  });
});
