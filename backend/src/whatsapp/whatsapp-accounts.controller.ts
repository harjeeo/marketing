import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { WorkspaceGuard } from '../common/guards/workspace.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { WhatsappAccountsService } from './whatsapp-accounts.service';
import { CreateWhatsappAccountDto } from './dto/create-account.dto';

@Controller('workspaces/:workspaceId/whatsapp/accounts')
@UseGuards(JwtAuthGuard, WorkspaceGuard, RolesGuard)
export class WhatsappAccountsController {
  constructor(private readonly service: WhatsappAccountsService) {}

  @Get()
  findAll(@Param('workspaceId') workspaceId: string) {
    return this.service.findAll(workspaceId);
  }

  @Post()
  @Roles('OWNER', 'ADMIN')
  create(@Param('workspaceId') workspaceId: string, @Body() dto: CreateWhatsappAccountDto) {
    return this.service.create(workspaceId, dto);
  }

  @Delete(':id')
  @Roles('OWNER', 'ADMIN')
  remove(@Param('workspaceId') workspaceId: string, @Param('id') id: string) {
    return this.service.remove(workspaceId, id);
  }
}
