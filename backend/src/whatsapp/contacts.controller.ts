import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Express } from 'express';
import type { Response } from 'express';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { WorkspaceGuard } from '../common/guards/workspace.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { Roles } from '../common/decorators/roles.decorator';
import { ContactsService } from './contacts.service';
import { CreateContactDto } from './dto/create-contact.dto';
import { UpdateContactDto } from './dto/update-contact.dto';

@Controller('workspaces/:workspaceId/whatsapp/contacts')
@UseGuards(JwtAuthGuard, WorkspaceGuard, RolesGuard)
export class ContactsController {
  constructor(private readonly service: ContactsService) {}

  @Get()
  findAll(@Param('workspaceId') workspaceId: string, @Query('tag') tag?: string) {
    return this.service.findAll(workspaceId, tag);
  }

  @Get('tags')
  listTags(@Param('workspaceId') workspaceId: string) {
    return this.service.listTags(workspaceId);
  }

  @Get('export')
  async export(@Param('workspaceId') workspaceId: string, @Res() res: Response) {
    const csv = await this.service.exportToCsv(workspaceId);
    res.set({
      'Content-Type': 'text/csv',
      'Content-Disposition': 'attachment; filename="contacts.csv"',
    });
    res.send(csv);
  }

  @Post()
  @Roles('OWNER', 'ADMIN', 'SALES_AGENT')
  create(@Param('workspaceId') workspaceId: string, @Body() dto: CreateContactDto) {
    return this.service.create(workspaceId, dto);
  }

  @Post('import')
  @Roles('OWNER', 'ADMIN', 'SALES_AGENT')
  @UseInterceptors(FileInterceptor('file'))
  import(@Param('workspaceId') workspaceId: string, @UploadedFile() file?: Express.Multer.File) {
    if (!file) {
      throw new BadRequestException('No file uploaded');
    }
    return this.service.importFromCsv(workspaceId, file.buffer);
  }

  @Patch(':id')
  @Roles('OWNER', 'ADMIN', 'SALES_AGENT')
  update(
    @Param('workspaceId') workspaceId: string,
    @Param('id') id: string,
    @Body() dto: UpdateContactDto,
  ) {
    return this.service.update(workspaceId, id, dto);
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
