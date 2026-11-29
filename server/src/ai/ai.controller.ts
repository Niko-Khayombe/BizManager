import {
  Body,
  Controller,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { BusinessMembershipGuard } from '../business/guards/business-membership.guard.js';
import { PermissionsGuard } from '../business/permissions/permissions.guard.js';
import { RequirePermissions } from '../business/permissions/permissions.decorator.js';
import { AiChatDto } from './dto/ai-chat.dto.js';
import { AiService } from './ai.service.js';

@Controller('businesses/:businessId/ai')
@UseGuards(JwtAuthGuard)
export class AiController {
  constructor(private readonly aiService: AiService) {}

  @Post('chat')
  @UseGuards(BusinessMembershipGuard, PermissionsGuard)
  @RequirePermissions('reports.read')
  chat(
    @Param('businessId') businessId: string,
    @Body() dto: AiChatDto,
  ) {
    return this.aiService.chat(businessId, dto.message);
  }
}
