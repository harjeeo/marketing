import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Logger,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { createHmac, timingSafeEqual } from 'crypto';
import type { Request } from 'express';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Meta calls this endpoint directly — no JWT here. It is instead protected by
 * the verify-token handshake (GET) and the X-Hub-Signature-256 HMAC check (POST).
 */
@Controller('webhooks/whatsapp')
export class WebhookController {
  private readonly logger = new Logger(WebhookController.name);

  constructor(private readonly prisma: PrismaService) {}

  @Get()
  verify(
    @Query('hub.mode') mode: string,
    @Query('hub.verify_token') verifyToken: string,
    @Query('hub.challenge') challenge: string,
  ) {
    const expected = process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;
    if (mode === 'subscribe' && expected && verifyToken === expected) {
      return challenge;
    }
    throw new BadRequestException('Webhook verification failed');
  }

  @Post()
  async receive(
    @Body() payload: any,
    @Headers('x-hub-signature-256') signature: string,
    @Req() req: Request,
  ) {
    const appSecret = process.env.META_APP_SECRET;
    if (appSecret) {
      const raw = (req as any).rawBody as Buffer | undefined;
      if (!raw || !this.isSignatureValid(raw, signature, appSecret)) {
        throw new BadRequestException('Invalid webhook signature');
      }
    } else {
      this.logger.warn('META_APP_SECRET not set — skipping webhook signature verification');
    }

    await this.prisma.webhookEvent.create({
      data: { source: 'whatsapp', payload },
    });

    await this.processStatuses(payload);
    return { received: true };
  }

  private isSignatureValid(raw: Buffer, signatureHeader: string, appSecret: string): boolean {
    if (!signatureHeader?.startsWith('sha256=')) return false;
    const expected = createHmac('sha256', appSecret).update(raw).digest('hex');
    const provided = signatureHeader.replace('sha256=', '');
    try {
      return timingSafeEqual(Buffer.from(expected), Buffer.from(provided));
    } catch {
      return false;
    }
  }

  private async processStatuses(payload: any) {
    const changes = payload?.entry?.flatMap((e: any) => e.changes ?? []) ?? [];

    for (const change of changes) {
      const statuses = change?.value?.statuses ?? [];
      for (const status of statuses) {
        const nextStatus = this.mapMetaStatus(status.status);
        if (!nextStatus || !status.id) continue;

        await this.prisma.messageLog.updateMany({
          where: { providerMessageId: status.id },
          data: { status: nextStatus },
        });
      }
    }
  }

  private mapMetaStatus(status: string): 'SENT' | 'DELIVERED' | 'READ' | 'FAILED' | null {
    switch (status) {
      case 'sent':
        return 'SENT';
      case 'delivered':
        return 'DELIVERED';
      case 'read':
        return 'READ';
      case 'failed':
        return 'FAILED';
      default:
        return null;
    }
  }
}
