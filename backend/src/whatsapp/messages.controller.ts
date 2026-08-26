import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { WorkspaceGuard } from '../common/guards/workspace.guard';
import { MessagesService } from './messages.service';
import { ReplyMessageDto } from './dto/reply-message.dto';

@Controller('workspaces/:workspaceId/whatsapp/messages')
@UseGuards(JwtAuthGuard, WorkspaceGuard)
export class MessagesController {
  constructor(private readonly service: MessagesService) {}

  @Get()
  findAll(@Param('workspaceId') workspaceId: string, @Query('contactId') contactId?: string) {
    return this.service.findAll(workspaceId, contactId);
  }

  @Post('reply')
  reply(@Param('workspaceId') workspaceId: string, @Body() dto: ReplyMessageDto) {
    return this.service.reply(workspaceId, dto);
  }
}
