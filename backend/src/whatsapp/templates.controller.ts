import { Body, Controller, Delete, Get, Param, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { WorkspaceGuard } from '../common/guards/workspace.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { TemplatesService } from './templates.service';
import { CreateTemplateDto } from './dto/create-template.dto';

@Controller('workspaces/:workspaceId/whatsapp/templates')
@UseGuards(JwtAuthGuard, WorkspaceGuard, RolesGuard)
export class TemplatesController {
  constructor(private readonly service: TemplatesService) {}

  @Get()
  findAll(@Param('workspaceId') workspaceId: string) {
    return this.service.findAll(workspaceId);
  }

  @Post()
  @Roles('OWNER', 'ADMIN', 'CONTENT_MANAGER')
  create(@Param('workspaceId') workspaceId: string, @Body() dto: CreateTemplateDto) {
    return this.service.create(workspaceId, dto);
  }

  @Delete(':id')
  @Roles('OWNER', 'ADMIN', 'CONTENT_MANAGER')
  remove(@Param('workspaceId') workspaceId: string, @Param('id') id: string) {
    return this.service.remove(workspaceId, id);
  }
}
