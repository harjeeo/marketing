import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateContactDto } from './dto/create-contact.dto';

@Injectable()
export class ContactsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(workspaceId: string, dto: CreateContactDto) {
    const existing = await this.prisma.contact.findUnique({
      where: { workspaceId_phone: { workspaceId, phone: dto.phone } },
    });
    if (existing) {
      throw new ConflictException('A contact with this phone number already exists');
    }

    return this.prisma.contact.create({
      data: {
        workspaceId,
        phone: dto.phone,
        name: dto.name,
        tags: dto.tags ?? [],
      },
    });
  }

  findAll(workspaceId: string) {
    return this.prisma.contact.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOneOrThrow(workspaceId: string, id: string) {
    const contact = await this.prisma.contact.findFirst({ where: { id, workspaceId } });
    if (!contact) {
      throw new NotFoundException('Contact not found');
    }
    return contact;
  }

  async optOut(workspaceId: string, id: string) {
    await this.findOneOrThrow(workspaceId, id);
    return this.prisma.contact.update({ where: { id }, data: { optedOut: true } });
  }

  async remove(workspaceId: string, id: string) {
    await this.findOneOrThrow(workspaceId, id);
    await this.prisma.contact.delete({ where: { id } });
    return { success: true };
  }
}
