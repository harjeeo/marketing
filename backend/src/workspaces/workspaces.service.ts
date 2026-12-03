import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { slugify } from '../common/utils/slugify';
import { CreateWorkspaceDto } from './dto/create-workspace.dto';

@Injectable()
export class WorkspacesService {
  constructor(private readonly prisma: PrismaService) {}

  async findMyWorkspaces(userId: string) {
    const memberships = await this.prisma.workspaceMember.findMany({
      where: { userId },
      include: { workspace: true },
      orderBy: { createdAt: 'asc' },
    });

    return memberships.map((m) => ({
      id: m.workspace.id,
      name: m.workspace.name,
      slug: m.workspace.slug,
      role: m.role,
    }));
  }

  async create(userId: string, dto: CreateWorkspaceDto) {
    const baseSlug = slugify(dto.name) || 'workspace';

    return this.prisma.$transaction(async (tx) => {
      let slug = baseSlug;
      let suffix = 1;
      while (await tx.workspace.findUnique({ where: { slug } })) {
        slug = `${baseSlug}-${suffix++}`;
      }

      const workspace = await tx.workspace.create({
        data: { name: dto.name, slug },
      });

      await tx.workspaceMember.create({
        data: { workspaceId: workspace.id, userId, role: 'OWNER' },
      });

      return { id: workspace.id, name: workspace.name, slug: workspace.slug, role: 'OWNER' as const };
    });
  }
}
