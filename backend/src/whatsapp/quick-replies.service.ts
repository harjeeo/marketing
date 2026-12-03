import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateQuickReplyDto } from './dto/create-quick-reply.dto';
import { UpdateQuickReplyDto } from './dto/update-quick-reply.dto';

@Injectable()
export class QuickRepliesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(workspaceId: string) {
    return this.prisma.quickReply.findMany({
      where: { workspaceId },
      orderBy: { title: 'asc' },
    });
  }

  create(workspaceId: string, dto: CreateQuickReplyDto) {
    return this.prisma.quickReply.create({
      data: { workspaceId, title: dto.title, text: dto.text },
    });
  }

  async update(workspaceId: string, id: string, dto: UpdateQuickReplyDto) {
    await this.findOneOrThrow(workspaceId, id);
    return this.prisma.quickReply.update({
      where: { id },
      data: { ...(dto.title !== undefined ? { title: dto.title } : {}), ...(dto.text !== undefined ? { text: dto.text } : {}) },
    });
  }

  async remove(workspaceId: string, id: string) {
    await this.findOneOrThrow(workspaceId, id);
    await this.prisma.quickReply.delete({ where: { id } });
    return { success: true };
  }

  private async findOneOrThrow(workspaceId: string, id: string) {
    const quickReply = await this.prisma.quickReply.findFirst({ where: { id, workspaceId } });
    if (!quickReply) {
      throw new NotFoundException('Quick reply not found');
    }
    return quickReply;
  }
}
