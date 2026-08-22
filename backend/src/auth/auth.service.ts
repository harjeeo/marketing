import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { PrismaService } from '../prisma/prisma.service';
import { slugify } from '../common/utils/slugify';
import { SignupDto } from './dto/signup.dto';
import { LoginDto } from './dto/login.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwtService: JwtService,
  ) {}

  async signup(dto: SignupDto) {
    const existing = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const baseSlug = slugify(dto.workspaceName);

    const result = await this.prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { email: dto.email, passwordHash, name: dto.name },
      });

      let slug = baseSlug || 'workspace';
      let suffix = 1;
      while (await tx.workspace.findUnique({ where: { slug } })) {
        slug = `${baseSlug}-${suffix++}`;
      }

      const workspace = await tx.workspace.create({
        data: { name: dto.workspaceName, slug },
      });

      await tx.workspaceMember.create({
        data: { workspaceId: workspace.id, userId: user.id, role: 'OWNER' },
      });

      return { user, workspace };
    });

    return this.buildAuthResponse(result.user.id, result.user.email, result.workspace.id);
  }

  async login(dto: LoginDto) {
    const user = await this.prisma.user.findUnique({ where: { email: dto.email } });
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const membership = await this.prisma.workspaceMember.findFirst({
      where: { userId: user.id },
      orderBy: { createdAt: 'asc' },
    });

    return this.buildAuthResponse(user.id, user.email, membership?.workspaceId);
  }

  private buildAuthResponse(userId: string, email: string, defaultWorkspaceId?: string) {
    const payload = { sub: userId, email };
    const accessToken = this.jwtService.sign(payload);

    return {
      accessToken,
      user: { id: userId, email },
      defaultWorkspaceId: defaultWorkspaceId ?? null,
    };
  }
}
