import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { WorkspaceGuard } from '../common/guards/workspace.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { ContactsService } from './contacts.service';
import { CreateContactDto } from './dto/create-contact.dto';

@Controller('workspaces/:workspaceId/whatsapp/contacts')
@UseGuards(JwtAuthGuard, WorkspaceGuard, RolesGuard)
export class ContactsController {
  constructor(private readonly service: ContactsService) {}

  @Get()
  findAll(@Param('workspaceId') workspaceId: string) {
    return this.service.findAll(workspaceId);
  }

  @Post()
  @Roles('OWNER', 'ADMIN', 'SALES_AGENT')
  create(@Param('workspaceId') workspaceId: string, @Body() dto: CreateContactDto) {
    return this.service.create(workspaceId, dto);
  }

  @Patch(':id/opt-out')
  @Roles('OWNER', 'ADMIN', 'SALES_AGENT')
  optOut(@Param('workspaceId') workspaceId: string, @Param('id') id: string) {
    return this.service.optOut(workspaceId, id);
  }

  @Delete(':id')
  @Roles('OWNER', 'ADMIN')
  remove(@Param('workspaceId') workspaceId: string, @Param('id') id: string) {
    return this.service.remove(workspaceId, id);
  }
}
