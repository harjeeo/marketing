import { Injectable } from '@nestjs/common';
import { stringify } from 'csv-stringify/sync';
import PDFDocument from 'pdfkit';
import { PrismaService } from '../prisma/prisma.service';

const DAILY_VOLUME_DAYS = 14;

export interface AnalyticsOverview {
  totalContacts: number;
  totalCampaigns: number;
  totalReplies: number;
  totalSent: number;
  statusCounts: Record<string, number>;
  deliveryRate: number;
  dailyVolume: { date: string; count: number }[];
  campaignBreakdown: {
    id: string;
    name: string;
    status: string;
    counts: Record<string, number>;
    total: number;
  }[];
}

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(workspaceId: string): Promise<AnalyticsOverview> {
    const since = new Date();
    since.setDate(since.getDate() - (DAILY_VOLUME_DAYS - 1));
    since.setHours(0, 0, 0, 0);

    const [totalContacts, totalCampaigns, statusGroups, totalReplies, recentOutbound, campaigns] =
      await Promise.all([
        this.prisma.contact.count({ where: { workspaceId } }),
        this.prisma.campaign.count({ where: { workspaceId } }),
        this.prisma.messageLog.groupBy({
          by: ['status'],
          where: { workspaceId, direction: 'OUTBOUND' },
          _count: { _all: true },
        }),
        this.prisma.messageLog.count({ where: { workspaceId, direction: 'INBOUND' } }),
        this.prisma.messageLog.findMany({
          where: { workspaceId, direction: 'OUTBOUND', createdAt: { gte: since } },
          select: { createdAt: true },
        }),
        this.prisma.campaign.findMany({
          where: { workspaceId },
          orderBy: { createdAt: 'desc' },
          take: 10,
          include: { messages: { select: { status: true } } },
        }),
      ]);

    const statusCounts: Record<string, number> = {
      QUEUED: 0,
      SENT: 0,
      DELIVERED: 0,
      READ: 0,
      FAILED: 0,
    };
    for (const group of statusGroups) {
      statusCounts[group.status] = group._count._all;
    }

    const totalSent = Object.values(statusCounts).reduce((sum, n) => sum + n, 0);
    const delivered = statusCounts.DELIVERED + statusCounts.READ;
    const deliveryRate = totalSent > 0 ? delivered / totalSent : 0;

    const dailyVolume = this.buildDailySeries(recentOutbound.map((m) => m.createdAt));

    const campaignBreakdown = campaigns.map((c) => {
      const counts: Record<string, number> = {
        QUEUED: 0,
        SENT: 0,
        DELIVERED: 0,
        READ: 0,
        FAILED: 0,
      };
      for (const m of c.messages) counts[m.status]++;
      return { id: c.id, name: c.name, status: c.status, counts, total: c.messages.length };
    });

    return {
      totalContacts,
      totalCampaigns,
      totalReplies,
      totalSent,
      statusCounts,
      deliveryRate,
      dailyVolume,
      campaignBreakdown,
    };
  }

  async exportCsv(workspaceId: string): Promise<string> {
    const overview = await this.getOverview(workspaceId);
    const rows: string[][] = [];

    rows.push(['WhatsApp Analytics Report']);
    rows.push(['Generated at', new Date().toISOString()]);
    rows.push([]);

    rows.push(['Summary']);
    rows.push(['Total contacts', String(overview.totalContacts)]);
    rows.push(['Total campaigns', String(overview.totalCampaigns)]);
    rows.push(['Messages sent', String(overview.totalSent)]);
    rows.push(['Replies received', String(overview.totalReplies)]);
    rows.push(['Delivery rate', `${Math.round(overview.deliveryRate * 100)}%`]);
    rows.push([]);

    rows.push(['Message status breakdown']);
    rows.push(['Status', 'Count']);
    for (const [status, count] of Object.entries(overview.statusCounts)) {
      rows.push([status, String(count)]);
    }
    rows.push([]);

    rows.push(['Daily send volume (last 14 days)']);
    rows.push(['Date', 'Messages sent']);
    for (const d of overview.dailyVolume) {
      rows.push([d.date, String(d.count)]);
    }
    rows.push([]);

    rows.push(['Campaign breakdown (most recent 10)']);
    rows.push(['Campaign', 'Status', 'Total', 'Queued', 'Sent', 'Delivered', 'Read', 'Failed']);
    for (const c of overview.campaignBreakdown) {
      rows.push([
        c.name,
        c.status,
        String(c.total),
        String(c.counts.QUEUED ?? 0),
        String(c.counts.SENT ?? 0),
        String(c.counts.DELIVERED ?? 0),
        String(c.counts.READ ?? 0),
        String(c.counts.FAILED ?? 0),
      ]);
    }

    return stringify(rows);
  }

  async exportPdf(workspaceId: string): Promise<Buffer> {
    const [overview, workspace] = await Promise.all([
      this.getOverview(workspaceId),
      this.prisma.workspace.findUnique({ where: { id: workspaceId } }),
    ]);

    const doc = new PDFDocument({ margin: 48 });
    const chunks: Buffer[] = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    const done = new Promise<Buffer>((resolve) => {
      doc.on('end', () => resolve(Buffer.concat(chunks)));
    });

    doc.fontSize(18).text('WhatsApp Analytics Report', { align: 'left' });
    if (workspace) {
      doc.fontSize(11).fillColor('#666666').text(workspace.name);
    }
    doc
      .fontSize(9)
      .fillColor('#9c9c9c')
      .text(`Generated ${new Date().toLocaleString()}`);
    doc.moveDown(1);

    doc.fillColor('#191919').fontSize(13).text('Summary');
    doc.moveDown(0.3);
    const summaryRows: [string, string][] = [
      ['Total contacts', String(overview.totalContacts)],
      ['Total campaigns', String(overview.totalCampaigns)],
      ['Messages sent', String(overview.totalSent)],
      ['Replies received', String(overview.totalReplies)],
      ['Delivery rate', `${Math.round(overview.deliveryRate * 100)}%`],
    ];
    doc.fontSize(10);
    for (const [label, value] of summaryRows) {
      doc.fillColor('#666666').text(label, { continued: true, width: 200 });
      doc.fillColor('#191919').text(`   ${value}`);
    }
    doc.moveDown(1);

    doc.fillColor('#191919').fontSize(13).text('Message status breakdown');
    doc.moveDown(0.3);
    doc.fontSize(10);
    for (const [status, count] of Object.entries(overview.statusCounts)) {
      doc.fillColor('#666666').text(status, { continued: true, width: 200 });
      doc.fillColor('#191919').text(`   ${count}`);
    }
    doc.moveDown(1);

    doc.fillColor('#191919').fontSize(13).text('Campaign breakdown');
    doc.moveDown(0.3);
    doc.fontSize(9);
    for (const c of overview.campaignBreakdown) {
      doc
        .fillColor('#191919')
        .text(`${c.name}  —  ${c.status}  —  ${c.total} messages`, { continued: false });
      doc
        .fillColor('#666666')
        .text(
          `   Queued ${c.counts.QUEUED ?? 0} · Sent ${c.counts.SENT ?? 0} · Delivered ${c.counts.DELIVERED ?? 0} · Read ${c.counts.READ ?? 0} · Failed ${c.counts.FAILED ?? 0}`,
        );
      doc.moveDown(0.3);
    }
    if (overview.campaignBreakdown.length === 0) {
      doc.fillColor('#9c9c9c').text('No campaigns yet.');
    }

    doc.end();
    return done;
  }

  private buildDailySeries(dates: Date[]): { date: string; count: number }[] {
    const counts = new Map<string, number>();
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    for (let i = DAILY_VOLUME_DAYS - 1; i >= 0; i--) {
      const day = new Date(today);
      day.setDate(day.getDate() - i);
      counts.set(day.toISOString().slice(0, 10), 0);
    }

    for (const date of dates) {
      const key = date.toISOString().slice(0, 10);
      if (counts.has(key)) counts.set(key, (counts.get(key) ?? 0) + 1);
    }

    return [...counts.entries()].map(([date, count]) => ({ date, count }));
  }
}
