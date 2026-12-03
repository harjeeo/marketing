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

export interface TemplateComponent {
  type: 'HEADER' | 'BODY' | 'FOOTER' | 'BUTTONS';
  format?: 'TEXT' | 'IMAGE';
  text?: string;
  example?: Record<string, unknown>;
}

export interface CreateTemplateParams {
  wabaId: string;
  accessToken: string;
  name: string;
  language: string;
  category: string;
  components: TemplateComponent[];
}

export interface CreateTemplateResult {
  success: boolean;
  metaTemplateId?: string;
  status?: string;
  error?: string;
}

export interface UploadHeaderImageResult {
  success: boolean;
  handle?: string;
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

  /**
   * Registers a template definition with Meta for review/approval. This is
   * what actually makes a custom template usable in a campaign — saving one
   * only to our own database (without this call) leaves it permanently
   * unusable, since the Cloud API only sends templates that really exist
   * and are approved on the WABA.
   */
  async createMessageTemplate(params: CreateTemplateParams): Promise<CreateTemplateResult> {
    const { wabaId, accessToken, name, language, category, components } = params;
    const url = `${GRAPH_API_BASE}/${wabaId}/message_templates`;

    try {
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ name, language, category, components }),
      });

      const data = (await response.json()) as any;

      if (!response.ok) {
        this.logger.warn(`Template creation failed: ${JSON.stringify(data)}`);
        return { success: false, error: data?.error?.error_user_msg ?? data?.error?.message ?? 'Unknown error from WhatsApp API' };
      }

      return { success: true, metaTemplateId: data?.id, status: data?.status };
    } catch (err) {
      this.logger.error(`Template creation request errored: ${(err as Error).message}`);
      return { success: false, error: (err as Error).message };
    }
  }

  /**
   * Uploads a header image via Meta's resumable upload API and returns the
   * media "handle" required when submitting an IMAGE-header template for
   * review. This is an app-level operation (app access token), independent
   * of any specific WhatsApp Business Account's user token.
   */
  async uploadHeaderImage(params: {
    appId: string;
    appSecret: string;
    fileBuffer: Buffer;
    fileName: string;
    mimeType: string;
  }): Promise<UploadHeaderImageResult> {
    const { appId, appSecret, fileBuffer, fileName, mimeType } = params;
    const appAccessToken = `${appId}|${appSecret}`;

    try {
      const sessionUrl = `${GRAPH_API_BASE}/${appId}/uploads?file_name=${encodeURIComponent(fileName)}&file_length=${fileBuffer.length}&file_type=${encodeURIComponent(mimeType)}&access_token=${appAccessToken}`;
      const sessionResponse = await fetch(sessionUrl, { method: 'POST' });
      const sessionData = (await sessionResponse.json()) as any;

      if (!sessionResponse.ok || !sessionData?.id) {
        this.logger.warn(`Upload session creation failed: ${JSON.stringify(sessionData)}`);
        return { success: false, error: sessionData?.error?.message ?? 'Failed to start upload session' };
      }

      const uploadUrl = `${GRAPH_API_BASE}/${sessionData.id}`;
      const uploadResponse = await fetch(uploadUrl, {
        method: 'POST',
        headers: {
          Authorization: `OAuth ${appAccessToken}`,
          'Content-Type': 'application/octet-stream',
        },
        body: new Uint8Array(fileBuffer),
      });
      const uploadData = (await uploadResponse.json()) as any;

      if (!uploadResponse.ok || !uploadData?.h) {
        this.logger.warn(`File upload failed: ${JSON.stringify(uploadData)}`);
        return { success: false, error: uploadData?.error?.message ?? 'Failed to upload file' };
      }

      return { success: true, handle: uploadData.h };
    } catch (err) {
      this.logger.error(`Header image upload errored: ${(err as Error).message}`);
      return { success: false, error: (err as Error).message };
    }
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
