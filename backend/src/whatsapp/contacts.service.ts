import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { parse } from 'csv-parse/sync';
import { stringify } from 'csv-stringify/sync';
import { PrismaService } from '../prisma/prisma.service';
import { CreateContactDto } from './dto/create-contact.dto';
import { UpdateContactDto } from './dto/update-contact.dto';

export interface ImportResult {
  imported: number;
  skipped: number;
  errors: string[];
}

@Injectable()
export class ContactsService {
  constructor(private readonly prisma: PrismaService) {}

  async create(workspaceId: string, dto: CreateContactDto) {
    const phone = this.normalizePhone(dto.phone);
    const existing = await this.prisma.contact.findUnique({
      where: { workspaceId_phone: { workspaceId, phone } },
    });
    if (existing) {
      throw new ConflictException('A contact with this phone number already exists');
    }

    return this.prisma.contact.create({
      data: {
        workspaceId,
        phone,
        name: dto.name,
        tags: dto.tags ?? [],
      },
    });
  }

  findAll(workspaceId: string, tag?: string) {
    return this.prisma.contact.findMany({
      where: { workspaceId, ...(tag ? { tags: { has: tag } } : {}) },
      orderBy: { createdAt: 'desc' },
    });
  }

  async listTags(workspaceId: string): Promise<string[]> {
    const contacts = await this.prisma.contact.findMany({
      where: { workspaceId },
      select: { tags: true },
    });
    const tags = new Set<string>();
    for (const c of contacts) {
      for (const t of c.tags) tags.add(t);
    }
    return [...tags].sort();
  }

  async findOneOrThrow(workspaceId: string, id: string) {
    const contact = await this.prisma.contact.findFirst({ where: { id, workspaceId } });
    if (!contact) {
      throw new NotFoundException('Contact not found');
    }
    return contact;
  }

  async update(workspaceId: string, id: string, dto: UpdateContactDto) {
    await this.findOneOrThrow(workspaceId, id);
    return this.prisma.contact.update({
      where: { id },
      data: {
        ...(dto.name !== undefined ? { name: dto.name } : {}),
        ...(dto.tags !== undefined ? { tags: dto.tags } : {}),
      },
    });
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

  /**
   * Expects a header row with at least a `phone` column, plus optional
   * `name` and `tags` (pipe- or comma-separated within the cell) columns.
   * Existing phone numbers (within this workspace) are skipped, not
   * overwritten — re-importing the same file is always safe.
   */
  async importFromCsv(workspaceId: string, buffer: Buffer): Promise<ImportResult> {
    let rows: Record<string, string>[];
    try {
      rows = parse(buffer, { columns: true, skip_empty_lines: true, trim: true });
    } catch (err) {
      return { imported: 0, skipped: 0, errors: [`Could not parse CSV: ${(err as Error).message}`] };
    }

    const result: ImportResult = { imported: 0, skipped: 0, errors: [] };

    for (const [index, row] of rows.entries()) {
      const rawPhone = row.phone ?? row.Phone ?? row.PHONE;
      if (!rawPhone) {
        result.errors.push(`Row ${index + 2}: missing phone column`);
        continue;
      }

      const phone = this.normalizePhone(rawPhone);
      const name = row.name ?? row.Name ?? row.NAME ?? undefined;
      const rawTags = row.tags ?? row.Tags ?? row.TAGS;
      const tags = rawTags
        ? rawTags
            .split(/[|,]/)
            .map((t) => t.trim())
            .filter(Boolean)
        : [];

      const existing = await this.prisma.contact.findUnique({
        where: { workspaceId_phone: { workspaceId, phone } },
      });
      if (existing) {
        result.skipped++;
        continue;
      }

      await this.prisma.contact.create({ data: { workspaceId, phone, name, tags } });
      result.imported++;
    }

    return result;
  }

  async exportToCsv(workspaceId: string): Promise<string> {
    const contacts = await this.prisma.contact.findMany({
      where: { workspaceId },
      orderBy: { createdAt: 'asc' },
    });

    return stringify(
      contacts.map((c) => ({
        name: c.name ?? '',
        phone: c.phone,
        tags: c.tags.join('|'),
        optedOut: c.optedOut ? 'true' : 'false',
      })),
      { header: true, columns: ['name', 'phone', 'tags', 'optedOut'] },
    );
  }

  /** Strips everything but digits, so contacts created manually match the
   * digit-only phone format WhatsApp webhooks send in their "from" field. */
  private normalizePhone(phone: string): string {
    return phone.replace(/[^0-9]/g, '');
  }
}
