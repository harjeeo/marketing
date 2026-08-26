import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { WhatsappCloudApiService } from './whatsapp-cloud-api.service';
import { decryptSecret } from '../common/utils/crypto.util';
import { ReplyMessageDto } from './dto/reply-message.dto';

@Injectable()
export class MessagesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudApi: WhatsappCloudApiService,
  ) {}

  findAll(workspaceId: string, contactId?: string) {
    return this.prisma.messageLog.findMany({
      where: { workspaceId, ...(contactId ? { contactId } : {}) },
      include: { contact: true, campaign: true },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }

  async reply(workspaceId: string, dto: ReplyMessageDto) {
    const contact = await this.prisma.contact.findFirst({
      where: { id: dto.contactId, workspaceId },
    });
    if (!contact) throw new NotFoundException('Contact not found');

    const lastMessage = await this.prisma.messageLog.findFirst({
      where: { workspaceId, contactId: contact.id },
      orderBy: { createdAt: 'desc' },
      include: { whatsappAccount: true },
    });
    if (!lastMessage) {
      throw new BadRequestException(
        'No prior conversation with this contact — send a template message via a campaign first',
      );
    }

    const account = lastMessage.whatsappAccount;
    const accessToken = decryptSecret(account.accessTokenEncrypted);

    const result = await this.cloudApi.sendTextMessage({
      phoneNumberId: account.phoneNumberId,
      accessToken,
      toPhone: contact.phone,
      text: dto.text,
    });

    if (!result.success) {
      throw new BadRequestException(result.error ?? 'Failed to send reply');
    }

    return this.prisma.messageLog.create({
      data: {
        workspaceId,
        whatsappAccountId: account.id,
        contactId: contact.id,
        direction: 'OUTBOUND',
        status: 'SENT',
        content: dto.text,
        providerMessageId: result.providerMessageId,
      },
    });
  }
}
