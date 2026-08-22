import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

/**
 * Enforces tenant isolation: the authenticated user must be a member of the
 * workspace referenced by the `:workspaceId` route param. Attaches the
 * membership (and its role) to the request for downstream guards/handlers.
 */
@Injectable()
export class WorkspaceGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const workspaceId = request.params?.workspaceId;
    const userId = request.user?.userId;

    if (!workspaceId || !userId) {
      throw new ForbiddenException('Workspace access denied');
    }

    const membership = await this.prisma.workspaceMember.findUnique({
      where: { workspaceId_userId: { workspaceId, userId } },
    });

    if (!membership) {
      throw new ForbiddenException('You are not a member of this workspace');
    }

    request.workspaceMember = membership;
    return true;
  }
}
