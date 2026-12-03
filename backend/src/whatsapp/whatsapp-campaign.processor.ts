import { Processor, WorkerHost } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { Job } from 'bullmq';
import { PrismaService } from '../prisma/prisma.service';
import { WhatsappCloudApiService } from './whatsapp-cloud-api.service';
import { decryptSecret } from '../common/utils/crypto.util';
import { WHATSAPP_CAMPAIGN_QUEUE } from './whatsapp.constants';

interface SendCampaignJobData {
  workspaceId: string;
  campaignId: string;
}

/**
 * Sends queued messages for a campaign one at a time, respecting a fixed
 * delay between sends so a single campaign cannot burst past WhatsApp's
 * rate limits. BullMQ's own concurrency=1 keeps campaigns from overlapping.
 */
@Processor(WHATSAPP_CAMPAIGN_QUEUE, { concurrency: 1 })
export class WhatsappCampaignProcessor extends WorkerHost {
  private readonly logger = new Logger(WhatsappCampaignProcessor.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cloudApi: WhatsappCloudApiService,
  ) {
    super();
  }

  async process(job: Job<SendCampaignJobData>): Promise<void> {
    const { campaignId } = job.data;

    const campaign = await this.prisma.campaign.findUnique({
      where: { id: campaignId },
      include: { template: true, whatsappAccount: true },
    });

    if (!campaign) {
      this.logger.warn(`Campaign ${campaignId} no longer exists, skipping`);
      return;
    }

    if (campaign.status !== 'RUNNING') {
      await this.prisma.campaign.update({ where: { id: campaignId }, data: { status: 'RUNNING' } });
    }

    const pendingMessages = await this.prisma.messageLog.findMany({
      where: { campaignId, status: 'QUEUED' },
      include: { contact: true },
    });

    const accessToken = decryptSecret(campaign.whatsappAccount.accessTokenEncrypted);

    for (const message of pendingMessages) {
      if (!message.contact) continue;

      const result = await this.cloudApi.sendTemplateMessage({
        phoneNumberId: campaign.whatsappAccount.phoneNumberId,
        accessToken,
        toPhone: message.contact.phone,
        templateName: campaign.template.name,
        language: campaign.template.language,
        variables: [],
      });

      await this.prisma.messageLog.update({
        where: { id: message.id },
        data: result.success
          ? { status: 'SENT', providerMessageId: result.providerMessageId }
          : { status: 'FAILED', content: `${message.content}\n[error] ${result.error}` },
      });

      // Stay comfortably under WhatsApp's per-second rate limits.
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }

    await this.prisma.campaign.update({
      where: { id: campaignId },
      data: { status: 'COMPLETED' },
    });
  }
}
