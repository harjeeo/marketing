import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateTemplateDto } from './dto/create-template.dto';

@Injectable()
export class TemplatesService {
  constructor(private readonly prisma: PrismaService) {}

  create(workspaceId: string, dto: CreateTemplateDto) {
    return this.prisma.messageTemplate.create({
      data: {
        workspaceId,
        whatsappAccountId: dto.whatsappAccountId,
        name: dto.name,
        language: dto.language ?? 'en',
        category: dto.category,
        bodyText: dto.bodyText,
        variables: dto.variables ?? [],
      },
    });
  }

  findAll(workspaceId: string) {
    return this.prisma.messageTemplate.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOneOrThrow(workspaceId: string, id: string) {
    const template = await this.prisma.messageTemplate.findFirst({ where: { id, workspaceId } });
    if (!template) {
      throw new NotFoundException('Template not found');
    }
    return template;
  }

  async remove(workspaceId: string, id: string) {
    await this.findOneOrThrow(workspaceId, id);
    await this.prisma.messageTemplate.delete({ where: { id } });
    return { success: true };
  }
}
