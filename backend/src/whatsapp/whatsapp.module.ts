import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { WhatsappAccountsService } from './whatsapp-accounts.service';
import { WhatsappAccountsController } from './whatsapp-accounts.controller';
import { TemplatesService } from './templates.service';
import { TemplatesController } from './templates.controller';
import { ContactsService } from './contacts.service';
import { ContactsController } from './contacts.controller';
import { CampaignsService } from './campaigns.service';
import { CampaignsController } from './campaigns.controller';
import { MessagesService } from './messages.service';
import { MessagesController } from './messages.controller';
import { WebhookController } from './webhook.controller';
import { AnalyticsService } from './analytics.service';
import { AnalyticsController } from './analytics.controller';
import { QuickRepliesService } from './quick-replies.service';
import { QuickRepliesController } from './quick-replies.controller';
import { WhatsappCloudApiService } from './whatsapp-cloud-api.service';
import { WhatsappCampaignProcessor } from './whatsapp-campaign.processor';
import { WHATSAPP_CAMPAIGN_QUEUE } from './whatsapp.constants';

@Module({
  imports: [BullModule.registerQueue({ name: WHATSAPP_CAMPAIGN_QUEUE })],
  controllers: [
    WhatsappAccountsController,
    TemplatesController,
    ContactsController,
    CampaignsController,
    MessagesController,
    WebhookController,
    AnalyticsController,
    QuickRepliesController,
  ],
  providers: [
    WhatsappAccountsService,
    TemplatesService,
    ContactsService,
    CampaignsService,
    MessagesService,
    WhatsappCloudApiService,
    WhatsappCampaignProcessor,
    AnalyticsService,
    QuickRepliesService,
  ],
})
export class WhatsappModule {}
