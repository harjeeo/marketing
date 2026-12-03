'use client';

import { useEffect, useState } from 'react';
import { HugeiconsIcon } from '@hugeicons/react';
import { Download01Icon } from '@hugeicons/core-free-icons';
import { apiFetch, apiPath, getWorkspaceId, getToken } from '@/lib/api';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

interface Overview {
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

const STATUS_ORDER = ['QUEUED', 'SENT', 'DELIVERED', 'READ', 'FAILED'] as const;

const STATUS_COLOR: Record<string, string> = {
  QUEUED: '#9c9c9c',
  SENT: '#257de0',
  DELIVERED: '#0aac23',
  READ: '#006c10',
  FAILED: '#dc3c3d',
};

const STATUS_LABEL: Record<string, string> = {
  QUEUED: 'Queued',
  SENT: 'Sent',
  DELIVERED: 'Delivered',
  READ: 'Read',
  FAILED: 'Failed',
};

function formatDay(iso: string) {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
}

export default function AnalyticsPage() {
  const workspaceId = getWorkspaceId()!;
  const [data, setData] = useState<Overview | null>(null);
  const [exporting, setExporting] = useState<'csv' | 'pdf' | null>(null);

  useEffect(() => {
    apiFetch<Overview>(apiPath(workspaceId, '/whatsapp/analytics/overview')).then(setData);
  }, [workspaceId]);

  async function handleExport(format: 'csv' | 'pdf') {
    setExporting(format);
    try {
      const response = await fetch(
        `${API_URL}${apiPath(workspaceId, `/whatsapp/analytics/export.${format}`)}`,
        { headers: { Authorization: `Bearer ${getToken()}` } },
      );
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `analytics-report.${format}`;
      link.click();
      URL.revokeObjectURL(url);
    } finally {
      setExporting(null);
    }
  }

  if (!data) {
    return <p className="text-sm text-neutral-500">Loading analytics…</p>;
  }

  const maxDaily = Math.max(1, ...data.dailyVolume.map((d) => d.count));
  const maxStatus = Math.max(1, ...STATUS_ORDER.map((s) => data.statusCounts[s] ?? 0));

  const tiles = [
    { label: 'Total contacts', value: data.totalContacts },
    { label: 'Total campaigns', value: data.totalCampaigns },
    { label: 'Messages sent', value: data.totalSent },
    { label: 'Replies received', value: data.totalReplies },
    { label: 'Delivery rate', value: `${Math.round(data.deliveryRate * 100)}%` },
  ];

  return (
    <div>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold text-neutral-900">Analytics</h1>
          <p className="mt-1 text-sm text-neutral-500">WhatsApp performance overview</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={() => handleExport('csv')}
            disabled={exporting !== null}
            className="flex items-center gap-2 rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-600 hover:bg-neutral-50 disabled:opacity-50"
          >
            <HugeiconsIcon icon={Download01Icon} size={16} />
            {exporting === 'csv' ? 'Exporting…' : 'Export CSV'}
          </button>
          <button
            onClick={() => handleExport('pdf')}
            disabled={exporting !== null}
            className="flex items-center gap-2 rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium text-neutral-600 hover:bg-neutral-50 disabled:opacity-50"
          >
            <HugeiconsIcon icon={Download01Icon} size={16} />
            {exporting === 'pdf' ? 'Exporting…' : 'Export PDF'}
          </button>
        </div>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-xl border border-neutral-200 bg-white p-4">
            <p className="text-xs font-medium text-neutral-500">{t.label}</p>
            <p className="mt-1 text-2xl font-semibold text-neutral-900">{t.value}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-neutral-200 bg-white p-6">
          <h2 className="text-sm font-semibold text-neutral-900">Message status breakdown</h2>
          <p className="mt-0.5 text-xs text-neutral-500">Outbound messages by current status</p>

          <div className="mt-6 space-y-3">
            {STATUS_ORDER.map((status) => {
              const count = data.statusCounts[status] ?? 0;
              const pct = (count / maxStatus) * 100;
              return (
                <div key={status} className="flex items-center gap-3">
                  <span className="w-20 shrink-0 text-xs font-medium text-neutral-600">
                    {STATUS_LABEL[status]}
                  </span>
                  <div className="h-2.5 flex-1 rounded-full bg-neutral-100">
                    <div
                      className="h-2.5 rounded-full"
                      style={{ width: `${pct}%`, backgroundColor: STATUS_COLOR[status] }}
                    />
                  </div>
                  <span className="w-10 shrink-0 text-right text-xs text-neutral-500">{count}</span>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-neutral-200 bg-white p-6">
          <h2 className="text-sm font-semibold text-neutral-900">Daily send volume</h2>
          <p className="mt-0.5 text-xs text-neutral-500">Last 14 days</p>

          <div className="mt-6 flex h-40 items-end gap-1.5">
            {data.dailyVolume.map((d) => (
              <div key={d.date} className="group relative flex flex-1 flex-col items-center">
                <div
                  className="w-full rounded-t"
                  style={{
                    height: `${Math.max(2, (d.count / maxDaily) * 100)}%`,
                    backgroundColor: '#257de0',
                    minHeight: '2px',
                  }}
                  title={`${formatDay(d.date)}: ${d.count} sent`}
                />
              </div>
            ))}
          </div>
          <div className="mt-2 flex gap-1.5 text-[10px] text-neutral-400">
            {data.dailyVolume.map((d, i) => (
              <span key={d.date} className="flex-1 text-center">
                {i % 2 === 0 ? formatDay(d.date) : ''}
              </span>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-6 rounded-xl border border-neutral-200 bg-white p-6">
        <h2 className="text-sm font-semibold text-neutral-900">Campaign breakdown</h2>
        <p className="mt-0.5 text-xs text-neutral-500">Most recent 10 campaigns</p>

        <div className="mt-4 flex items-center gap-4 text-xs text-neutral-500">
          {STATUS_ORDER.map((status) => (
            <span key={status} className="flex items-center gap-1.5">
              <span
                className="inline-block h-2 w-2 rounded-full"
                style={{ backgroundColor: STATUS_COLOR[status] }}
              />
              {STATUS_LABEL[status]}
            </span>
          ))}
        </div>

        <div className="mt-4 space-y-3">
          {data.campaignBreakdown.map((c) => (
            <div key={c.id}>
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-neutral-800">{c.name}</span>
                <span className="text-neutral-500">{c.total} messages</span>
              </div>
              <div className="mt-1.5 flex h-2.5 overflow-hidden rounded-full bg-neutral-100">
                {STATUS_ORDER.map((status) => {
                  const count = c.counts[status] ?? 0;
                  if (count === 0 || c.total === 0) return null;
                  return (
                    <div
                      key={status}
                      style={{
                        width: `${(count / c.total) * 100}%`,
                        backgroundColor: STATUS_COLOR[status],
                      }}
                      title={`${STATUS_LABEL[status]}: ${count}`}
                    />
                  );
                })}
              </div>
            </div>
          ))}
          {data.campaignBreakdown.length === 0 && (
            <p className="text-sm text-neutral-500">No campaigns yet.</p>
          )}
        </div>
      </div>
    </div>
  );
}
