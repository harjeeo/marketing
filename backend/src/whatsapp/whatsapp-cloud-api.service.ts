import { Injectable, Logger } from '@nestjs/common';

const GRAPH_API_BASE = 'https://graph.facebook.com/v20.0';

export interface SendTemplateMessageParams {
  phoneNumberId: string;
  accessToken: string;
  toPhone: string;
  templateName: string;
  language: string;
  variables: string[];
}

export interface SendTextMessageParams {
  phoneNumberId: string;
  accessToken: string;
  toPhone: string;
  text: string;
}

export interface SendResult {
  success: boolean;
  providerMessageId?: string;
  error?: string;
}

/**
 * Thin adapter around Meta's official WhatsApp Business Cloud API.
 * Isolated here so the rest of the app never talks to Graph API directly —
 * swapping providers or mocking for tests only touches this file.
 */
@Injectable()
export class WhatsappCloudApiService {
  private readonly logger = new Logger(WhatsappCloudApiService.name);

  async sendTemplateMessage(params: SendTemplateMessageParams): Promise<SendResult> {
    const { phoneNumberId, accessToken, toPhone, templateName, language, variables } = params;

    const url = `${GRAPH_API_BASE}/${phoneNumberId}/messages`;
    const body = {
      messaging_product: 'whatsapp',
      to: toPhone,
      type: 'template',
      template: {
        name: templateName,
        language: { code: language },
        components:
          variables.length > 0
            ? [
                {
                  type: 'body',
                  parameters: variables.map((text) => ({ type: 'text', text })),
                },
              ]
            : [],
      },
    };

    return this.post(url, accessToken, body);
  }

  /**
   * Free-form text reply. Only valid within the 24-hour customer service
   * window opened by an inbound message — Meta rejects it outside that
   * window, at which point a template message (sendTemplateMessage) is
   * required instead.
   */
  async sendTextMessage(params: SendTextMessageParams): Promise<SendResult> {
    const { phoneNumberId, accessToken, toPhone, text } = params;

    const url = `${GRAPH_API_BASE}/${phoneNumberId}/messages`;
    const body = {
      messaging_product: 'whatsapp',
      to: toPhone,
      type: 'text',
      text: { body: text },
    };

    return this.post(url, accessToken, body);
  }

  private async post(url: string, accessToken: string, body: unknown): Promise<SendResult> {
    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(body),
      });

      const data = (await response.json()) as any;

      if (!response.ok) {
        this.logger.warn(`WhatsApp send failed: ${JSON.stringify(data)}`);
        return { success: false, error: data?.error?.message ?? 'Unknown error from WhatsApp API' };
      }

      return { success: true, providerMessageId: data?.messages?.[0]?.id };
    } catch (err) {
      this.logger.error(`WhatsApp send request errored: ${(err as Error).message}`);
      return { success: false, error: (err as Error).message };
    }
  }
}
