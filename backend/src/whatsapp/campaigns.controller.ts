import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { WorkspaceGuard } from '../common/guards/workspace.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { CampaignsService } from './campaigns.service';
import { CreateCampaignDto } from './dto/create-campaign.dto';

@Controller('workspaces/:workspaceId/whatsapp/campaigns')
@UseGuards(JwtAuthGuard, WorkspaceGuard, RolesGuard)
export class CampaignsController {
  constructor(private readonly service: CampaignsService) {}

  @Get()
  findAll(@Param('workspaceId') workspaceId: string) {
    return this.service.findAll(workspaceId);
  }

  @Get(':id')
  findOne(@Param('workspaceId') workspaceId: string, @Param('id') id: string) {
    return this.service.findOneOrThrow(workspaceId, id);
  }

  @Post()
  @Roles('OWNER', 'ADMIN', 'CONTENT_MANAGER')
  create(@Param('workspaceId') workspaceId: string, @Body() dto: CreateCampaignDto) {
    return this.service.create(workspaceId, dto);
  }

  @Patch(':id/launch')
  @Roles('OWNER', 'ADMIN')
  launch(@Param('workspaceId') workspaceId: string, @Param('id') id: string) {
    return this.service.launch(workspaceId, id);
  }

  @Patch(':id/pause')
  @Roles('OWNER', 'ADMIN')
  pause(@Param('workspaceId') workspaceId: string, @Param('id') id: string) {
    return this.service.pause(workspaceId, id);
  }

  @Patch(':id/cancel-schedule')
  @Roles('OWNER', 'ADMIN')
  cancelSchedule(@Param('workspaceId') workspaceId: string, @Param('id') id: string) {
    return this.service.cancelSchedule(workspaceId, id);
  }

  @Patch(':id/retry-failed')
  @Roles('OWNER', 'ADMIN')
  retryFailed(@Param('workspaceId') workspaceId: string, @Param('id') id: string) {
    return this.service.retryFailed(workspaceId, id);
  }
}
