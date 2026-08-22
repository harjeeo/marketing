import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class MessagesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(workspaceId: string, contactId?: string) {
    return this.prisma.messageLog.findMany({
      where: { workspaceId, ...(contactId ? { contactId } : {}) },
      include: { contact: true, campaign: true },
      orderBy: { createdAt: 'desc' },
      take: 200,
    });
  }
}
