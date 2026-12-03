import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { decryptSecret } from '../common/utils/crypto.util';
import { WhatsappCloudApiService, TemplateComponent } from './whatsapp-cloud-api.service';
import { CreateTemplateDto } from './dto/create-template.dto';

@Injectable()
export class TemplatesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudApi: WhatsappCloudApiService,
  ) {}

  async create(workspaceId: string, dto: CreateTemplateDto) {
    const account = await this.prisma.whatsappAccount.findFirst({
      where: { id: dto.whatsappAccountId, workspaceId },
    });
    if (!account) {
      throw new NotFoundException('WhatsApp account not found');
    }

    const name = this.sanitizeTemplateName(dto.name);
    const language = dto.language ?? 'en';
    const headerType = dto.headerType ?? 'NONE';
    const components = this.buildComponents(dto, headerType);

    const accessToken = decryptSecret(account.accessTokenEncrypted);
    const result = await this.cloudApi.createMessageTemplate({
      wabaId: account.wabaId,
      accessToken,
      name,
      language,
      category: dto.category,
      components,
    });

    if (!result.success) {
      throw new BadRequestException(result.error ?? 'Failed to create template with WhatsApp');
    }

    return this.prisma.messageTemplate.create({
      data: {
        workspaceId,
        whatsappAccountId: dto.whatsappAccountId,
        name,
        language,
        category: dto.category,
        headerType,
        headerText: headerType === 'TEXT' ? dto.headerText : null,
        headerImageHandle: headerType === 'IMAGE' ? dto.headerImageHandle : null,
        bodyText: dto.bodyText,
        variables: dto.variables ?? [],
        metaTemplateId: result.metaTemplateId,
        status: this.mapMetaStatus(result.status),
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

  private buildComponents(
    dto: CreateTemplateDto,
    headerType: 'NONE' | 'TEXT' | 'IMAGE',
  ): TemplateComponent[] {
    const components: TemplateComponent[] = [];

    if (headerType === 'TEXT' && dto.headerText) {
      components.push({ type: 'HEADER', format: 'TEXT', text: dto.headerText });
    } else if (headerType === 'IMAGE' && dto.headerImageHandle) {
      components.push({
        type: 'HEADER',
        format: 'IMAGE',
        example: { header_handle: [dto.headerImageHandle] },
      });
    }

    components.push({ type: 'BODY', text: dto.bodyText });

    return components;
  }

  private mapMetaStatus(status?: string): 'PENDING' | 'APPROVED' | 'REJECTED' | 'DISABLED' {
    switch (status) {
      case 'APPROVED':
        return 'APPROVED';
      case 'REJECTED':
        return 'REJECTED';
      case 'DISABLED':
        return 'DISABLED';
      default:
        return 'PENDING';
    }
  }

  /** Meta only accepts lowercase letters, numbers and underscores in template names. */
  private sanitizeTemplateName(name: string): string {
    return name
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9_]+/g, '_')
      .replace(/^_+|_+$/g, '');
  }
}
