import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { encryptSecret } from '../common/utils/crypto.util';
import { CreateWhatsappAccountDto } from './dto/create-account.dto';

@Injectable()
export class WhatsappAccountsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(workspaceId: string, dto: CreateWhatsappAccountDto) {
    const account = await this.prisma.whatsappAccount.create({
      data: {
        workspaceId,
        displayName: dto.displayName,
        phoneNumber: dto.phoneNumber,
        phoneNumberId: dto.phoneNumberId,
        wabaId: dto.wabaId,
        accessTokenEncrypted: encryptSecret(dto.accessToken),
      },
    });

    return this.toSafeAccount(account);
  }

  async findAll(workspaceId: string) {
    const accounts = await this.prisma.whatsappAccount.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
    });
    return accounts.map((a) => this.toSafeAccount(a));
  }

  async findOneOrThrow(workspaceId: string, id: string) {
    const account = await this.prisma.whatsappAccount.findFirst({
      where: { id, workspaceId },
    });
    if (!account) {
      throw new NotFoundException('WhatsApp account not found');
    }
    return account;
  }

  async remove(workspaceId: string, id: string) {
    await this.findOneOrThrow(workspaceId, id);
    await this.prisma.whatsappAccount.delete({ where: { id } });
    return { success: true };
  }

  private toSafeAccount(account: {
    id: string;
    displayName: string;
    phoneNumber: string;
    status: string;
    createdAt: Date;
  }) {
    const { id, displayName, phoneNumber, status, createdAt } = account;
    return { id, displayName, phoneNumber, status, createdAt };
  }
}
