import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Express } from 'express';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { WorkspaceGuard } from '../common/guards/workspace.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { TemplatesService } from './templates.service';
import { CreateTemplateDto } from './dto/create-template.dto';
import { WhatsappCloudApiService } from './whatsapp-cloud-api.service';

const MAX_HEADER_IMAGE_BYTES = 5 * 1024 * 1024;

@Controller('workspaces/:workspaceId/whatsapp/templates')
@UseGuards(JwtAuthGuard, WorkspaceGuard, RolesGuard)
export class TemplatesController {
  constructor(
    private readonly service: TemplatesService,
    private readonly cloudApi: WhatsappCloudApiService,
  ) {}

  @Get()
  findAll(@Param('workspaceId') workspaceId: string) {
    return this.service.findAll(workspaceId);
  }

  @Post()
  @Roles('OWNER', 'ADMIN', 'CONTENT_MANAGER')
  create(@Param('workspaceId') workspaceId: string, @Body() dto: CreateTemplateDto) {
    return this.service.create(workspaceId, dto);
  }

  @Post('upload-header-image')
  @Roles('OWNER', 'ADMIN', 'CONTENT_MANAGER')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: MAX_HEADER_IMAGE_BYTES } }))
  async uploadHeaderImage(@UploadedFile() file?: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }
    if (!file.mimetype.startsWith('image/')) {
      throw new BadRequestException('File must be an image');
    }

    const appId = process.env.META_APP_ID;
    const appSecret = process.env.META_APP_SECRET;
    if (!appId || !appSecret) {
      throw new BadRequestException(
        'Image header templates require META_APP_ID and META_APP_SECRET to be configured',
      );
    }

    const result = await this.cloudApi.uploadHeaderImage({
      appId,
      appSecret,
      fileBuffer: file.buffer,
      fileName: file.originalname,
      mimeType: file.mimetype,
    });

    if (!result.success) {
      throw new BadRequestException(result.error ?? 'Failed to upload image');
    }

    return { handle: result.handle };
  }

  @Delete(':id')
  @Roles('OWNER', 'ADMIN', 'CONTENT_MANAGER')
  remove(@Param('workspaceId') workspaceId: string, @Param('id') id: string) {
    return this.service.remove(workspaceId, id);
  }
}
