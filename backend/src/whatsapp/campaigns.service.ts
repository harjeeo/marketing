import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCampaignDto } from './dto/create-campaign.dto';
import { WHATSAPP_CAMPAIGN_QUEUE } from './whatsapp.constants';

function scheduledJobId(campaignId: string) {
  return `scheduled-${campaignId}`;
}

@Injectable()
export class CampaignsService {
  constructor(
    private readonly prisma: PrismaService,
    @InjectQueue(WHATSAPP_CAMPAIGN_QUEUE) private readonly campaignQueue: Queue,
  ) {}

  async create(workspaceId: string, dto: CreateCampaignDto) {
    const [account, template] = await Promise.all([
      this.prisma.whatsappAccount.findFirst({
        where: { id: dto.whatsappAccountId, workspaceId },
      }),
      this.prisma.messageTemplate.findFirst({ where: { id: dto.templateId, workspaceId } }),
    ]);

    if (!account) throw new NotFoundException('WhatsApp account not found');
    if (!template) throw new NotFoundException('Template not found');
    if (dto.contactIds.length === 0) {
      throw new BadRequestException('Select at least one contact');
    }

    let scheduledAt: Date | null = null;
    if (dto.scheduledAt) {
      scheduledAt = new Date(dto.scheduledAt);
      if (scheduledAt.getTime() <= Date.now()) {
        throw new BadRequestException('Scheduled time must be in the future');
      }
    }

    const contacts = await this.prisma.contact.findMany({
      where: { id: { in: dto.contactIds }, workspaceId, optedOut: false },
    });

    if (contacts.length === 0) {
      throw new BadRequestException('No eligible (non opted-out) contacts selected');
    }

    const campaign = await this.prisma.campaign.create({
      data: {
        workspaceId,
        whatsappAccountId: dto.whatsappAccountId,
        templateId: dto.templateId,
        name: dto.name,
        status: scheduledAt ? 'SCHEDULED' : 'DRAFT',
        scheduledAt,
      },
    });

    await this.prisma.messageLog.createMany({
      data: contacts.map((contact) => ({
        workspaceId,
        whatsappAccountId: dto.whatsappAccountId,
        campaignId: campaign.id,
        contactId: contact.id,
        direction: 'OUTBOUND' as const,
        status: 'QUEUED' as const,
        content: template.bodyText,
      })),
    });

    if (scheduledAt) {
      await this.campaignQueue.add(
        'send-campaign',
        { workspaceId, campaignId: campaign.id },
        { delay: scheduledAt.getTime() - Date.now(), jobId: scheduledJobId(campaign.id) },
      );
    }

    return campaign;
  }

  async findAll(workspaceId: string) {
    const campaigns = await this.prisma.campaign.findMany({
      where: { workspaceId },
      include: { _count: { select: { messages: true } } },
      orderBy: { createdAt: 'desc' },
    });

    // Prisma doesn't let a single relation be counted twice under different
    // filters in one _count block, so fetch the failed tally separately.
    const failedCounts = await this.prisma.messageLog.groupBy({
      by: ['campaignId'],
      where: { workspaceId, campaignId: { in: campaigns.map((c) => c.id) }, status: 'FAILED' },
      _count: { _all: true },
    });
    const failedByCampaign = new Map(failedCounts.map((f) => [f.campaignId, f._count._all]));

    return campaigns.map((c) => ({
      ...c,
      failedCount: failedByCampaign.get(c.id) ?? 0,
    }));
  }

  async findOneOrThrow(workspaceId: string, id: string) {
    const campaign = await this.prisma.campaign.findFirst({
      where: { id, workspaceId },
      include: { messages: true, template: true, whatsappAccount: true },
    });
    if (!campaign) {
      throw new NotFoundException('Campaign not found');
    }
    return campaign;
  }

  async launch(workspaceId: string, id: string) {
    const campaign = await this.findOneOrThrow(workspaceId, id);
    if (campaign.status === 'RUNNING' || campaign.status === 'COMPLETED') {
      throw new BadRequestException(`Campaign is already ${campaign.status.toLowerCase()}`);
    }

    // Replace any pending scheduled job so it can't also fire and double-send.
    const pendingJob = await this.campaignQueue.getJob(scheduledJobId(id));
    if (pendingJob) await pendingJob.remove();

    await this.prisma.campaign.update({ where: { id }, data: { status: 'RUNNING', scheduledAt: null } });
    await this.campaignQueue.add('send-campaign', { workspaceId, campaignId: id });

    return { success: true, status: 'RUNNING' };
  }

  async cancelSchedule(workspaceId: string, id: string) {
    const campaign = await this.findOneOrThrow(workspaceId, id);
    if (campaign.status !== 'SCHEDULED') {
      throw new BadRequestException('Campaign is not scheduled');
    }

    const pendingJob = await this.campaignQueue.getJob(scheduledJobId(id));
    if (pendingJob) await pendingJob.remove();

    return this.prisma.campaign.update({
      where: { id },
      data: { status: 'DRAFT', scheduledAt: null },
    });
  }

  async pause(workspaceId: string, id: string) {
    await this.findOneOrThrow(workspaceId, id);
    return this.prisma.campaign.update({ where: { id }, data: { status: 'PAUSED' } });
  }

  async retryFailed(workspaceId: string, id: string) {
    const campaign = await this.findOneOrThrow(workspaceId, id);
    if (campaign.status === 'RUNNING' || campaign.status === 'SCHEDULED') {
      throw new BadRequestException(`Campaign is ${campaign.status.toLowerCase()}, nothing to retry yet`);
    }

    const failedCount = await this.prisma.messageLog.count({
      where: { campaignId: id, status: 'FAILED' },
    });
    if (failedCount === 0) {
      throw new BadRequestException('No failed messages to retry');
    }

    await this.prisma.messageLog.updateMany({
      where: { campaignId: id, status: 'FAILED' },
      data: { status: 'QUEUED', retryCount: 0 },
    });

    await this.prisma.campaign.update({ where: { id }, data: { status: 'RUNNING' } });
    await this.campaignQueue.add('send-campaign', { workspaceId, campaignId: id });

    return { success: true, retrying: failedCount };
  }
}
