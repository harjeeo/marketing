import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

const DAILY_VOLUME_DAYS = 14;

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getOverview(workspaceId: string) {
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
