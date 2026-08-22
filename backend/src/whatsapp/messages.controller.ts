import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { WorkspaceGuard } from '../common/guards/workspace.guard';
import { MessagesService } from './messages.service';

@Controller('workspaces/:workspaceId/whatsapp/messages')
@UseGuards(JwtAuthGuard, WorkspaceGuard)
export class MessagesController {
  constructor(private readonly service: MessagesService) {}

  @Get()
  findAll(@Param('workspaceId') workspaceId: string, @Query('contactId') contactId?: string) {
    return this.service.findAll(workspaceId, contactId);
  }
}
